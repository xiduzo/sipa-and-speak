/**
 * pg-boss on Bun against REAL Postgres: the worker setup creates the queues,
 * installs the nightly schedules (Europe/Amsterdam), runs a job end to end and
 * drops a duplicate send. Skipped unless TEST_DATABASE_URL is set (CI provides
 * a postgres service container).
 *
 *   TEST_DATABASE_URL=postgres://postgres:pg@localhost:55433/postgres bun test
 */
// Pin the pg-mem `db` mock like every other suite in this bun process.
import "../../__test-support__/harness";

import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { sleep } from "bun";
import pg from "pg";
import { PgBoss } from "pg-boss";
import { createPgBossQueue, startJobWorkers } from "../pg-boss";
import type { JobHandlers, JobMap } from "../registry";
import { CRON_JOBS, CRON_TIMEZONE, JOB_NAMES } from "../registry";

const url = process.env.TEST_DATABASE_URL;
const SCHEMA = `pgboss_test_${process.pid}`;

describe.skipIf(!url)("pg-boss job runner on real Postgres", () => {
  let boss: PgBoss;
  const received: JobMap["matching.expireRequest"][] = [];
  let resolveReceived: (() => void) | null = null;

  beforeAll(async () => {
    boss = new PgBoss({ connectionString: url, schema: SCHEMA });
    boss.on("error", (err) => console.error("[pg-boss test]", err));
    await boss.start();
    const noop = () => Promise.resolve();
    const handlers = Object.fromEntries(
      JOB_NAMES.map((name) => [name, noop])
    ) as unknown as JobHandlers;
    handlers["matching.expireRequest"] = (payload) => {
      received.push(payload);
      resolveReceived?.();
      return Promise.resolve();
    };
    await startJobWorkers(boss, handlers, { pollingIntervalSeconds: 0.5 });
  });

  afterAll(async () => {
    await boss?.stop({ graceful: true, timeout: 5000 });
    const pool = new pg.Pool({ connectionString: url, max: 1 });
    await pool.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await pool.end();
  });

  it("creates every queue and the nightly schedules", async () => {
    for (const name of JOB_NAMES) {
      // biome-ignore lint/performance/noAwaitInLoops: a handful of lookups.
      expect(await boss.getQueue(name)).not.toBeNull();
    }
    const schedules = await boss.getSchedules();
    expect(schedules.map((s) => s.name).sort()).toEqual(
      Object.keys(CRON_JOBS).sort()
    );
    expect(schedules.map((s) => s.timezone)).toEqual(
      schedules.map(() => CRON_TIMEZONE)
    );
  });

  it("runs a sent job end to end; a duplicate send is dropped", async () => {
    const queue = createPgBossQueue(boss);
    const done = new Promise<void>((resolve) => {
      resolveReceived = resolve;
    });
    await queue.send(
      "matching.expireRequest",
      { matchRequestId: "mr-pg" },
      { key: "mr-pg" }
    );
    await queue.send(
      "matching.expireRequest",
      { matchRequestId: "mr-pg" },
      { key: "mr-pg" }
    );
    await done;
    // Give a (wrongly) duplicated job time to be picked up too.
    await sleep(1500);
    expect(received).toEqual([{ matchRequestId: "mr-pg" }]);
  });

  it("a startAfter in the future keeps the job waiting", async () => {
    const queue = createPgBossQueue(boss);
    await queue.send(
      "matching.expireRequest",
      { matchRequestId: "mr-later" },
      { key: "mr-later", startAfter: new Date(Date.now() + 60 * 60 * 1000) }
    );
    await sleep(1500);
    expect(received.map((r) => r.matchRequestId)).not.toContain("mr-later");
  });
});
