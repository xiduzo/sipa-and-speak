/**
 * Typed job registry for time-based behaviour (docs/CONTEXT.md, "Job runner").
 *
 * A job is a named, delayed or recurring piece of work. This module is shared
 * code below every context: it names each job and its payload, and defines the
 * `JobQueue` port contexts use to schedule one. The handlers live in the
 * OWNING context (scheduling, matching, identity, the outbox) and are wired to
 * names in `composition/worker.ts`; pg-boss (`./pg-boss.ts`) runs them in the
 * worker role.
 *
 * Contexts schedule jobs from OUTBOX SUBSCRIBERS, never from routers, so a job
 * exists iff the state change that asked for it committed.
 *
 * pg-boss gives at-least-once execution, and two sends of the same job are not
 * reliably collapsed by `singletonKey`. So: every send carries a deterministic
 * `key` (turned into the pg-boss job id, which IS unique), and every handler
 * re-reads the current state when it runs and does nothing when the job is
 * stale (the meetup was cancelled, rescheduled, already answered…).
 */
import { createHash } from "node:crypto";

/** A meetup job is pinned to the meetup time it was scheduled for. */
export interface MeetupTimeJob {
  meetupId: string;
  /** ISO instant of `meetup.scheduled_at` when the job was scheduled. */
  scheduledAt: string;
}

/** Job name → payload. Payloads are JSON: dates travel as ISO strings. */
export interface JobMap {
  "identity.retention": Record<string, never>;
  "matching.expireRequest": { matchRequestId: string };
  "meetup.attendancePrompt": MeetupTimeJob;
  "meetup.closeUnreported": MeetupTimeJob;
  /** `round` pins the job to one proposal round; a counter-proposal starts a new one. */
  "meetup.expireProposal": { meetupId: string; round: number };
  "meetup.reminder": MeetupTimeJob;
  "outbox.housekeeping": Record<string, never>;
}

export type JobName = keyof JobMap;

export const JOB_NAMES = [
  "identity.retention",
  "matching.expireRequest",
  "meetup.attendancePrompt",
  "meetup.closeUnreported",
  "meetup.expireProposal",
  "meetup.reminder",
  "outbox.housekeeping",
] as const satisfies readonly JobName[];

/** Handling context the runner passes to every job handler. */
export interface JobContext {
  /** pg-boss job id (stable across retries of the same job). */
  jobId: string;
  /** When the handler runs. Handlers compare it with the state they load. */
  now: Date;
}

export type JobHandler<K extends JobName> = (
  payload: JobMap[K],
  ctx: JobContext
) => Promise<void>;

/** One handler per job name: the worker refuses to start with a gap. */
export type JobHandlers = { [K in JobName]: JobHandler<K> };

export interface JobSendOptions {
  /**
   * Deterministic dedupe key. Two sends with the same name + key create ONE
   * job (it becomes the pg-boss job id).
   */
  key: string;
  /** Do not run before this instant. Omitted: run as soon as possible. */
  startAfter?: Date;
}

/** The port a context schedules jobs through (pg-boss in the worker). */
export interface JobQueue {
  send: <K extends JobName>(
    name: K,
    payload: JobMap[K],
    options: JobSendOptions
  ) => Promise<void>;
}

/** Nightly jobs, as cron expressions in `CRON_TIMEZONE`. */
export const CRON_JOBS = {
  "identity.retention": "0 3 * * *",
  "outbox.housekeeping": "30 3 * * *",
} as const satisfies Partial<Record<JobName, string>>;

export const CRON_TIMEZONE = "Europe/Amsterdam";

/**
 * A UUID derived from `name` + `key` (SHA-1, RFC 4122 v5 layout), so the same
 * logical job always gets the same pg-boss id and a repeat send is a no-op.
 */
export function jobId(name: JobName, key: string): string {
  const hex = createHash("sha1").update(`${name}\u0000${key}`).digest("hex");
  // RFC 4122 variant: the top two bits of this byte are 10.
  const variant = ((Number.parseInt(hex.slice(16, 18), 16) % 64) + 128)
    .toString(16)
    .padStart(2, "0");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(18, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}
