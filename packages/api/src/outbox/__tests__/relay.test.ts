/**
 * Outbox relay against pg-mem: claiming, per-subscriber retry, backoff,
 * dead-lettering and the claim lease.
 */

import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import type {
  Subscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";
import { outboxEvent } from "@sip-and-speak/db/schema/platform";
import { eq } from "drizzle-orm";
import { memDb, resetDb, testDb } from "../../__test-support__/harness";
import { inSequence } from "../../lib/in-sequence";
import { must } from "../../lib/must";
import { commitAndEmit, domainEvent } from "../../unit-of-work";
import { createEventBus } from "../bus";
import { backoffMs, drainOnce, MAX_ATTEMPTS, startRelay } from "../relay";

const T0 = new Date("2030-01-01T12:00:00.000Z");
const at = (ms: number) => new Date(T0.getTime() + ms);

async function recordWarned(): Promise<string> {
  await commitAndEmit(async () => ({
    result: undefined,
    events: [
      domainEvent("StudentWarned", {
        flagId: "flag-1",
        targetId: "u-1",
        moderatorId: "mod-1",
        warnedAt: new Date("2030-01-01T11:00:00.000Z"),
      }),
    ],
  }));
  // Make the row due at T0 regardless of the wall clock.
  await testDb.update(outboxEvent).set({ occurredAt: T0, availableAt: T0 });
  const [row] = await testDb.select().from(outboxEvent);
  return must(row).id;
}

async function loadRow(id: string) {
  const [row] = await testDb
    .select()
    .from(outboxEvent)
    .where(eq(outboxEvent.id, id));
  return must(row);
}

function recorder(id: string, fail: () => boolean = () => false) {
  const calls: { payload: unknown; eventId: string }[] = [];
  const subscriber: Subscriber<"StudentWarned"> = {
    id,
    event: "StudentWarned",
    handle: (payload, ctx) => {
      if (fail()) {
        return Promise.reject(new Error(`${id} exploded`));
      }
      calls.push({ payload, eventId: ctx.eventId });
      return Promise.resolve();
    },
  };
  return { calls, subscriber };
}

const bus = (subscribers: SubscriberMap) => createEventBus(subscribers);

describe("backoffMs", () => {
  it("doubles per attempt and caps at 10 minutes", () => {
    expect(backoffMs(1)).toBe(2000);
    expect(backoffMs(2)).toBe(4000);
    expect(backoffMs(5)).toBe(32_000);
    expect(backoffMs(9)).toBe(512_000);
    expect(backoffMs(10)).toBe(600_000);
    expect(backoffMs(30)).toBe(600_000);
  });
});

describe("createEventBus", () => {
  it("rejects duplicate subscriber ids", () => {
    const a = recorder("same.id").subscriber;
    const b = recorder("same.id").subscriber;
    expect(() => createEventBus([a, b])).toThrow("duplicate subscriber id");
  });
});

describe("drainOnce", () => {
  beforeEach(() => {
    resetDb();
  });

  it("delivers to every subscriber and marks the row processed", async () => {
    const id = await recordWarned();
    const a = recorder("test.a");
    const b = recorder("test.b");

    const result = await drainOnce({
      db: testDb,
      bus: bus([a.subscriber, b.subscriber]),
      now: T0,
    });

    expect(result).toEqual({ claimed: 1, processed: 1, failed: 0, dead: 0 });
    expect(a.calls).toHaveLength(1);
    expect(b.calls).toHaveLength(1);
    expect(must(a.calls[0]).eventId).toBe(id);
    // jsonb turned the Date into a string; the relay revives it.
    const payload = must(a.calls[0]).payload as { warnedAt: Date };
    expect(payload.warnedAt).toBeInstanceOf(Date);

    const row = await loadRow(id);
    expect(row.processedAt).not.toBeNull();
    expect(row.lockedUntil).toBeNull();
    expect([...row.deliveredTo].sort()).toEqual(["test.a", "test.b"]);

    const again = await drainOnce({
      db: testDb,
      bus: bus([a.subscriber, b.subscriber]),
      now: at(60_000),
    });
    expect(again.claimed).toBe(0);
    expect(a.calls).toHaveLength(1);
  });

  it("marks a row with no subscribers processed", async () => {
    const id = await recordWarned();
    const result = await drainOnce({ db: testDb, bus: bus([]), now: T0 });
    expect(result.processed).toBe(1);
    expect((await loadRow(id)).processedAt).not.toBeNull();
  });

  it("retries only the failed subscriber, after the backoff", async () => {
    const id = await recordWarned();
    let failing = true;
    const ok = recorder("test.ok");
    const flaky = recorder("test.flaky", () => failing);
    const relayBus = bus([ok.subscriber, flaky.subscriber]);
    const warn = spyOn(console, "warn").mockImplementation(() => undefined);

    const first = await drainOnce({ db: testDb, bus: relayBus, now: T0 });
    expect(first).toEqual({ claimed: 1, processed: 0, failed: 1, dead: 0 });

    let row = await loadRow(id);
    expect(row.processedAt).toBeNull();
    expect(row.attempts).toBe(1);
    expect(row.deliveredTo).toEqual(["test.ok"]);
    expect(row.lastError).toContain("test.flaky");
    expect(row.lockedUntil).toBeNull();
    expect(row.availableAt.getTime()).toBe(T0.getTime() + backoffMs(1));

    // Not due yet.
    const early = await drainOnce({ db: testDb, bus: relayBus, now: at(1000) });
    expect(early.claimed).toBe(0);

    failing = false;
    const second = await drainOnce({
      db: testDb,
      bus: relayBus,
      now: at(backoffMs(1)),
    });
    expect(second.processed).toBe(1);
    expect(ok.calls).toHaveLength(1);
    expect(flaky.calls).toHaveLength(1);

    row = await loadRow(id);
    expect(row.processedAt).not.toBeNull();
    expect([...row.deliveredTo].sort()).toEqual(["test.flaky", "test.ok"]);
    warn.mockRestore();
  });

  it(`dead-letters a row after ${MAX_ATTEMPTS} failed attempts`, async () => {
    const id = await recordWarned();
    const broken = recorder("test.broken", () => true);
    const relayBus = bus([broken.subscriber]);
    const warn = spyOn(console, "warn").mockImplementation(() => undefined);
    const error = spyOn(console, "error").mockImplementation(() => undefined);

    let now = T0;
    const attempts = Array.from({ length: MAX_ATTEMPTS }, (_, i) => i + 1);
    await inSequence(attempts, async (attempt) => {
      const result = await drainOnce({ db: testDb, bus: relayBus, now });
      expect(result.claimed).toBe(1);
      expect(result.dead).toBe(attempt === MAX_ATTEMPTS ? 1 : 0);
      now = new Date(now.getTime() + backoffMs(attempt));
    });

    const row = await loadRow(id);
    expect(row.attempts).toBe(MAX_ATTEMPTS);
    expect(row.deadAt).not.toBeNull();
    expect(row.processedAt).toBeNull();
    expect(error).toHaveBeenCalledWith(
      "[outbox] dead",
      expect.objectContaining({ eventId: id, name: "StudentWarned" })
    );

    const later = await drainOnce({
      db: testDb,
      bus: relayBus,
      now: at(24 * 60 * 60 * 1000),
    });
    expect(later.claimed).toBe(0);
    warn.mockRestore();
    error.mockRestore();
  });

  it("a live lease keeps a claimed row from being processed twice", async () => {
    const id = await recordWarned();
    let release: () => void = () => undefined;
    let started: () => void = () => undefined;
    const handlerStarted = new Promise<void>((r) => {
      started = r;
    });
    let calls = 0;
    const slow: Subscriber<"StudentWarned"> = {
      id: "test.slow",
      event: "StudentWarned",
      handle: () => {
        calls += 1;
        started();
        return new Promise<void>((r) => {
          release = r;
        });
      },
    };
    const relayBus = bus([slow]);

    const first = drainOnce({
      db: testDb,
      bus: relayBus,
      now: T0,
      leaseSeconds: 30,
    });
    await handlerStarted;

    // A concurrent drain within the lease claims nothing.
    const concurrent = await drainOnce({
      db: testDb,
      bus: relayBus,
      now: at(10_000),
    });
    expect(concurrent.claimed).toBe(0);
    expect((await loadRow(id)).lockedUntil?.getTime()).toBe(
      T0.getTime() + 30_000
    );

    release();
    expect((await first).processed).toBe(1);
    expect(calls).toBe(1);
  });

  it("an expired lease makes the row claimable again (at-least-once)", async () => {
    const id = await recordWarned();
    // Simulate a relay that claimed the row and then died mid-delivery.
    await testDb
      .update(outboxEvent)
      .set({ lockedUntil: at(30_000) })
      .where(eq(outboxEvent.id, id));
    const a = recorder("test.a");

    const during = await drainOnce({
      db: testDb,
      bus: bus([a.subscriber]),
      now: at(29_000),
    });
    expect(during.claimed).toBe(0);

    const after = await drainOnce({
      db: testDb,
      bus: bus([a.subscriber]),
      now: at(31_000),
    });
    expect(after.processed).toBe(1);
    expect(a.calls).toHaveLength(1);
  });
});

describe("startRelay", () => {
  beforeEach(() => {
    resetDb();
  });
  afterEach(() => {
    memDb.public.none("DELETE FROM outbox_event");
  });

  it("drains on kick and stops cleanly", async () => {
    const a = recorder("test.a");
    const relay = startRelay({
      db: testDb,
      bus: bus([a.subscriber]),
      intervalMs: 60_000,
    });
    await commitAndEmit(async () => ({
      result: undefined,
      events: [
        domainEvent("StudentWarned", {
          flagId: "flag-2",
          targetId: "u-2",
          moderatorId: "mod-1",
          warnedAt: new Date(),
        }),
      ],
    }));
    // commitAndEmit kicked the relay; stop() waits for the in-flight drain.
    await relay.stop();
    expect(a.calls).toHaveLength(1);
  });
});
