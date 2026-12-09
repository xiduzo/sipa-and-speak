/**
 * The worker role: everything that runs outside a user request.
 *
 *   - the outbox relay (polls every 1 s, and drains at once on a Postgres
 *     NOTIFY on `OUTBOX_CHANNEL`, which commitAndEmit sends on commit);
 *   - the pg-boss job workers and the nightly cron schedules.
 *
 * Run exactly ONE worker replica: the relay's lease makes a second one safe
 * but useless, and the push retry dedupe (SentLedger) is per process.
 * Built by compose.ts; `stop()` is the graceful shutdown.
 */

import { startJobWorkers } from "@sip-and-speak/api/jobs/pg-boss";
import type { JobHandlers } from "@sip-and-speak/api/jobs/registry";
import type { EventBus } from "@sip-and-speak/api/outbox/bus";
import { OUTBOX_CHANNEL, startRelay } from "@sip-and-speak/api/outbox/relay";
import type { Db } from "@sip-and-speak/db";
import pg from "pg";
import type { PgBoss } from "pg-boss";

const RECONNECT_MS = 5000;

interface Listener {
  stop: () => Promise<void>;
}

/**
 * LISTEN on `channel` with a dedicated connection and call `onNotify` for
 * every notification. Reconnects after an error; polling covers the gap.
 */
function listen(
  connectionString: string,
  channel: string,
  onNotify: () => void
): Listener {
  let client: pg.Client | null = null;
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | null = null;

  const scheduleReconnect = (): void => {
    if (stopped || retry) {
      return;
    }
    retry = setTimeout(() => {
      retry = null;
      void connect();
    }, RECONNECT_MS);
  };

  async function connect(): Promise<void> {
    const next = new pg.Client({ connectionString });
    next.on("notification", onNotify);
    next.on("error", (err) => {
      console.warn("[outbox] LISTEN connection lost, polling meanwhile", err);
      client = null;
      next.end().catch(() => undefined);
      scheduleReconnect();
    });
    try {
      await next.connect();
      await next.query(`LISTEN ${next.escapeIdentifier(channel)}`);
      client = next;
      if (stopped) {
        await next.end();
      }
    } catch (err) {
      console.warn("[outbox] LISTEN failed, polling meanwhile", err);
      await next.end().catch(() => undefined);
      scheduleReconnect();
    }
  }
  void connect();

  return {
    async stop() {
      stopped = true;
      if (retry) {
        clearTimeout(retry);
      }
      await client?.end().catch(() => undefined);
    },
  };
}

export interface WorkerDeps {
  boss: PgBoss;
  bus: EventBus;
  connectionString: string;
  db: Db;
  jobHandlers: JobHandlers;
}

export interface WorkerHandle {
  stop: () => Promise<void>;
}

export async function startWorker({
  boss,
  bus,
  connectionString,
  db,
  jobHandlers,
}: WorkerDeps): Promise<WorkerHandle> {
  await startJobWorkers(boss, jobHandlers);
  console.info("[worker] pg-boss workers and schedules started");

  const relay = startRelay({ db, bus });
  const listener = listen(connectionString, OUTBOX_CHANNEL, () => relay.kick());
  console.info("[worker] outbox relay started (LISTEN + 1 s poll)");

  return {
    async stop() {
      await listener.stop();
      await relay.stop();
      // Let running jobs finish; pg-boss closes its pool afterwards.
      await boss.stop({ graceful: true, timeout: 30_000 });
      console.info("[worker] stopped");
    },
  };
}
