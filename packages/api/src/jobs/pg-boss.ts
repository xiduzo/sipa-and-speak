/**
 * pg-boss adapter for the job registry. The composition root
 * (apps/server/src/compose.ts) creates the `PgBoss` instance; this module only
 * receives it.
 *
 *   - `createPgBossQueue(boss)` — the `JobQueue` port contexts send through.
 *   - `startJobWorkers(boss, handlers)` — creates every queue, registers one
 *     worker per job name, and (re)installs the nightly cron schedules. Worker
 *     role only.
 */
import type { PgBoss } from "pg-boss";
import type {
  JobHandler,
  JobHandlers,
  JobMap,
  JobName,
  JobQueue,
} from "./registry";
import { CRON_JOBS, CRON_TIMEZONE, JOB_NAMES, jobId } from "./registry";

/** Retry policy for every queue: 5 retries, exponential from 30 s. */
const QUEUE_OPTIONS = {
  retryLimit: 5,
  retryDelay: 30,
  retryBackoff: true,
  retryDelayMax: 60 * 60,
  // Delayed jobs wait up to 7 days (closeUnreported) plus slack before they
  // become due; pg-boss deletes a job that sits in `created` longer than this.
  retentionSeconds: 30 * 24 * 60 * 60,
} as const;

export function createPgBossQueue(boss: PgBoss): JobQueue {
  return {
    async send(name, payload, options) {
      // A duplicate id makes pg-boss return null instead of inserting.
      await boss.send(name, payload, {
        id: jobId(name, options.key),
        ...(options.startAfter ? { startAfter: options.startAfter } : {}),
      });
    },
  };
}

export interface StartJobWorkersOptions {
  /** How often an idle worker polls for due jobs. Default 2 s. */
  pollingIntervalSeconds?: number;
}

async function work<K extends JobName>(
  boss: PgBoss,
  name: K,
  handler: JobHandler<K>,
  pollingIntervalSeconds: number
): Promise<void> {
  await boss.work<JobMap[K]>(
    name,
    { pollingIntervalSeconds, batchSize: 1 },
    async (jobs) => {
      for (const job of jobs) {
        // A throw fails this job; pg-boss retries it per QUEUE_OPTIONS.
        // biome-ignore lint/performance/noAwaitInLoops: batchSize is 1 — one job per call.
        await handler(job.data, { jobId: job.id, now: new Date() });
      }
    }
  );
}

/** Create the queues, start a worker per job and install the cron schedules. */
export async function startJobWorkers(
  boss: PgBoss,
  handlers: JobHandlers,
  { pollingIntervalSeconds = 2 }: StartJobWorkersOptions = {}
): Promise<void> {
  for (const name of JOB_NAMES) {
    // biome-ignore lint/performance/noAwaitInLoops: queues are created once at startup, in order.
    if (!(await boss.getQueue(name))) {
      await boss.createQueue(name, QUEUE_OPTIONS);
    }
  }
  await Promise.all(
    JOB_NAMES.map((name) =>
      work(
        boss,
        name,
        handlers[name] as JobHandler<typeof name>,
        pollingIntervalSeconds
      )
    )
  );
  await Promise.all(
    Object.entries(CRON_JOBS).map(([name, cron]) =>
      boss.schedule(name, cron, {}, { tz: CRON_TIMEZONE })
    )
  );
}
