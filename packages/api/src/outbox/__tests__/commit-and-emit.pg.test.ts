/**
 * commitAndEmit against REAL Postgres: the one guarantee pg-mem cannot prove,
 * because it does not emulate ROLLBACK. Skipped unless TEST_DATABASE_URL points
 * at a disposable database (CI provides a postgres service container).
 *
 *   TEST_DATABASE_URL=postgres://postgres:pg@localhost:55433/postgres bun test
 */
// The harness pins the global `db` mock for the whole bun process; importing it
// first keeps this file from disturbing the pg-mem suites. This test uses its
// own real-Postgres handle via `commitAndEmitOn`.
import "../../__test-support__/harness";

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "bun:test";
import { join } from "node:path";
import type { Db } from "@sip-and-speak/db";
import * as schema from "@sip-and-speak/db/schema";
import { outboxEvent } from "@sip-and-speak/db/schema/platform";
import { venue } from "@sip-and-speak/db/schema/scheduling";
import { sleep } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { commitAndEmitOn, domainEvent } from "../../unit-of-work";
import { createEventBus } from "../bus";
import { drainOnce, OUTBOX_CHANNEL } from "../relay";

const url = process.env.TEST_DATABASE_URL;
const MIGRATIONS_DIR = join(import.meta.dir, "../../../../db/src/migrations");

const warned = (flagId: string) =>
  domainEvent("StudentWarned", {
    flagId,
    targetId: "u-1",
    moderatorId: "mod-1",
    warnedAt: new Date(),
  });

describe.skipIf(!url)("commitAndEmit on real Postgres", () => {
  let pool: pg.Pool;
  let db: Db;

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: url, max: 2 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  });

  afterAll(async () => {
    await pool?.end();
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE outbox_event`);
    await db.delete(venue).where(eq(venue.name, "PG Seam Cafe"));
  });

  const insertVenue = (tx: Parameters<Parameters<Db["transaction"]>[0]>[0]) =>
    tx
      .insert(venue)
      .values({
        name: "PG Seam Cafe",
        latitude: 51.4,
        longitude: 5.45,
        isActive: true,
      })
      .returning({ id: venue.id });

  it("commits the state row and its outbox rows together", async () => {
    await commitAndEmitOn(db, async (tx) => {
      await insertVenue(tx);
      return { result: undefined, events: [warned("f-1"), warned("f-2")] };
    });

    const venues = await db
      .select()
      .from(venue)
      .where(eq(venue.name, "PG Seam Cafe"));
    const events = await db.select().from(outboxEvent);
    expect(venues).toHaveLength(1);
    expect(events.map((e) => e.name)).toEqual([
      "StudentWarned",
      "StudentWarned",
    ]);
  });

  it("a thrown work rolls back BOTH the state row and the outbox rows", async () => {
    await expect(
      commitAndEmitOn(db, async (tx) => {
        await insertVenue(tx);
        // Outbox rows already written in this transaction must vanish too.
        await tx
          .insert(outboxEvent)
          .values({ name: "StudentWarned", payload: { flagId: "doomed" } });
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    expect(
      await db.select().from(venue).where(eq(venue.name, "PG Seam Cafe"))
    ).toHaveLength(0);
    expect(await db.select().from(outboxEvent)).toHaveLength(0);
  });

  it("a failing outbox insert rolls back the state change", async () => {
    await expect(
      commitAndEmitOn(db, async (tx) => {
        await insertVenue(tx);
        // A null event name violates NOT NULL — the outbox write fails inside
        // the same transaction as the venue insert.
        return {
          result: undefined,
          events: [{ name: null as never, payload: { flagId: "bad" } }],
        };
      })
    ).rejects.toThrow();

    expect(
      await db.select().from(venue).where(eq(venue.name, "PG Seam Cafe"))
    ).toHaveLength(0);
    expect(await db.select().from(outboxEvent)).toHaveLength(0);
  });

  it("the relay claims, delivers and marks a row processed", async () => {
    await commitAndEmitOn(db, async () => ({
      result: undefined,
      events: [warned("f-relay")],
    }));
    const seen: string[] = [];
    const bus = createEventBus([
      {
        id: "test.pg",
        event: "StudentWarned",
        handle: (payload) => {
          seen.push(payload.flagId);
          return Promise.resolve();
        },
      },
    ]);

    const result = await drainOnce({
      db,
      bus,
      now: new Date(Date.now() + 1000),
    });

    expect(result.processed).toBe(1);
    expect(seen).toEqual(["f-relay"]);
    const [row] = await db.select().from(outboxEvent);
    expect(row?.deliveredTo).toEqual(["test.pg"]);
    expect(row?.processedAt).toBeInstanceOf(Date);
  });

  it("NOTIFYs the outbox channel on commit, never on rollback", async () => {
    const listener = new pg.Client({ connectionString: url });
    await listener.connect();
    const notes: string[] = [];
    listener.on("notification", (n) => notes.push(n.channel));
    await listener.query(`LISTEN ${listener.escapeIdentifier(OUTBOX_CHANNEL)}`);
    try {
      await expect(
        commitAndEmitOn(db, () => {
          throw new Error("boom");
        })
      ).rejects.toThrow("boom");
      await commitAndEmitOn(db, async () => ({
        result: undefined,
        events: [warned("f-notify")],
      }));
      await sleep(200);
      expect(notes).toEqual([OUTBOX_CHANNEL]);
    } finally {
      await listener.end();
    }
  });
});
