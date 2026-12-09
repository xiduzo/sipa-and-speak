/**
 * Time-based MatchRequest behaviour: a pending request expires after
 * `MATCH_REQUEST_EXPIRY_DAYS` (target architecture, Move 4).
 *
 *   MatchRequestSent ─▶ matching.expireRequest  +14 d
 *
 * The job is scheduled from an outbox subscriber. Nothing cancels it: the
 * handler re-reads the request and `MatchRequest.expire` returns null unless
 * it is still pending.
 */
import type { Subscriber } from "@sip-and-speak/contracts/events";
import { db } from "@sip-and-speak/db";
import { matchRequest } from "@sip-and-speak/db/schema/matching";
import { and, eq } from "drizzle-orm";
import type { JobHandlers, JobQueue } from "../../jobs/registry";
import { commitAndEmit } from "../../unit-of-work";
import { MatchRequest } from "./match-request-aggregate";

/** Product decision pending — proposed value. A pending request expires after this. */
export const MATCH_REQUEST_EXPIRY_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Matching's job-scheduling subscriber (worker role; needs the JobQueue). */
export function createMatchRequestJobSubscribers(
  jobs: JobQueue
): [Subscriber<"MatchRequestSent">] {
  return [
    {
      id: "matching.scheduleExpiryOnSent",
      event: "MatchRequestSent",
      handle: (event) =>
        jobs.send(
          "matching.expireRequest",
          { matchRequestId: event.matchRequestId },
          {
            key: event.matchRequestId,
            startAfter: new Date(
              event.sentAt.getTime() + MATCH_REQUEST_EXPIRY_DAYS * DAY_MS
            ),
          }
        ),
    },
  ];
}

export const matchingJobHandlers: Pick<JobHandlers, "matching.expireRequest"> =
  {
    async "matching.expireRequest"({ matchRequestId }, { now }) {
      const row = await db.query.matchRequest.findFirst({
        where: eq(matchRequest.id, matchRequestId),
      });
      if (!row) {
        return; // withdrawn: the row was hard-deleted
      }
      const decision = MatchRequest.expire(
        {
          id: row.id,
          requesterId: row.requesterId,
          receiverId: row.receiverId,
          status: row.status,
        },
        { now }
      );
      if (!decision) {
        return;
      }
      await commitAndEmit(async (tx) => {
        // Only while still pending: an answer that landed after the load wins.
        const updated = await tx
          .update(matchRequest)
          .set({ status: decision.state.status })
          .where(
            and(eq(matchRequest.id, row.id), eq(matchRequest.status, "pending"))
          )
          .returning({ id: matchRequest.id });
        return {
          result: undefined,
          events: updated.length > 0 ? decision.events : [],
        };
      });
    },
  };
