/**
 * Worker-role composition of the api contexts (docs/CONTEXT.md): the outbox
 * subscribers every context contributes and the job handler per job name.
 * Like `routers/index.ts` it imports contexts only through their index.ts and
 * injects what points "upstream" (the retention purgers of Conversation and
 * Moderation into Identity). apps/server/src/compose.ts calls it with the db,
 * the pg-boss JobQueue and the retention mode, and appends the notification
 * subscribers (a separate package api never imports).
 */
import type { SubscriberMap } from "@sip-and-speak/contracts/events";
import type { Db } from "@sip-and-speak/db";
import {
  authoredMessagesPurger,
  conversationSubscribers,
} from "../contexts/conversation";
import type { RetentionMode } from "../contexts/identity";
import { createRetentionJobHandlers } from "../contexts/identity";
import {
  createMatchRequestJobSubscribers,
  matchingJobHandlers,
} from "../contexts/matching";
import { commentsPurger, moderationSubscribers } from "../contexts/moderation";
import {
  createMeetupJobSubscribers,
  meetupJobHandlers,
  schedulingSubscribers,
} from "../contexts/scheduling";
import type { JobHandlers, JobQueue } from "../jobs/registry";
import { purgeProcessedOutbox } from "../outbox/relay";

export interface WorkerWiringDeps {
  db: Db;
  jobs: JobQueue;
  retentionMode: RetentionMode;
}

export interface WorkerWiring {
  jobHandlers: JobHandlers;
  /** Context subscribers: cascades first, then the job schedulers. */
  subscribers: SubscriberMap;
}

export function createWorkerWiring({
  db,
  jobs,
  retentionMode,
}: WorkerWiringDeps): WorkerWiring {
  return {
    subscribers: [
      // Cascades first, so a cascade's state change lands before the push for
      // the same event goes out (ADR-0005).
      ...schedulingSubscribers,
      ...conversationSubscribers,
      ...moderationSubscribers,
      ...createMeetupJobSubscribers(jobs),
      ...createMatchRequestJobSubscribers(jobs),
    ],
    jobHandlers: {
      ...meetupJobHandlers,
      ...matchingJobHandlers,
      ...createRetentionJobHandlers({
        mode: retentionMode,
        purgers: [authoredMessagesPurger, commentsPurger],
      }),
      async "outbox.housekeeping"(_payload, { now }) {
        const deleted = await purgeProcessedOutbox(db, now);
        console.info("[outbox] housekeeping", { deleted });
      },
    },
  };
}
