import type { JobMap, JobName, JobQueue, JobSendOptions } from "./registry";
import { jobId } from "./registry";

export interface SentJob {
  id: string;
  name: JobName;
  payload: JobMap[JobName];
  startAfter: Date | null;
}

/**
 * In-memory `JobQueue` for tests: records every distinct job (a repeat send
 * with the same name + key is dropped, as pg-boss drops a duplicate id).
 */
export class InMemoryJobQueue implements JobQueue {
  readonly sent: SentJob[] = [];

  send<K extends JobName>(
    name: K,
    payload: JobMap[K],
    options: JobSendOptions
  ): Promise<void> {
    const id = jobId(name, options.key);
    if (!this.sent.some((job) => job.id === id)) {
      this.sent.push({
        id,
        name,
        payload,
        startAfter: options.startAfter ?? null,
      });
    }
    return Promise.resolve();
  }

  /** Jobs of one name, in send order. */
  named<K extends JobName>(name: K): Array<SentJob & { payload: JobMap[K] }> {
    return this.sent.filter((job) => job.name === name) as Array<
      SentJob & { payload: JobMap[K] }
    >;
  }

  reset(): void {
    this.sent.length = 0;
  }
}
