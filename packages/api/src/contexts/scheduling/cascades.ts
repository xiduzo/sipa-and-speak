/**
 * Scheduling's reactions to other contexts' events: cancel a Student's active
 * meetup proposals when Moderation suspends or removes them, or when Identity
 * records that they deleted their account. Scheduling owns the meetup table,
 * so it owns these writes (ADR-0005). They are plain data
 * (`schedulingSubscribers`); apps/server hands them to the outbox relay.
 *
 * The cancellation is a deliberate bulk update rather than a per-row
 * `Meetup.cancel` aggregate call: the aggregate's cancel invariants (confirmed
 * only, before the meetup time) are participant rules, while a cascade must
 * also sweep *pending* proposals and past-scheduled rows.
 *
 * Each cascade writes through `commitAndEmit`, so cancelling proposals and
 * recording ProposalsCancelledByCascade (with the affected peer IDs, which the
 * notifications package subscribes to) commit together.
 *
 * Idempotency (the relay delivers at-least-once): the update is filtered on the
 * *from* states, so a repeat finds nothing left to change and records no event.
 * Each cascade also re-checks the Student's CURRENT status first, so a retry
 * that lands after a later moderation action (e.g. a StudentSuspended retry
 * after the suspension was already lifted) does not undo it.
 */

import type {
  Subscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";
import { meetup } from "@sip-and-speak/db/schema/scheduling";
import { and, eq, inArray, or } from "drizzle-orm";
import type { StudentStatus } from "../../lib/student-status";
import { currentStudentStatus } from "../../lib/student-status";
import type { BufferedEvent } from "../../unit-of-work";
import { commitAndEmit, domainEvent } from "../../unit-of-work";

/**
 * Cancel every active (pending or confirmed) meetup proposal the Student is
 * part of and record ProposalsCancelledByCascade with the affected peer IDs —
 * only while the Student is still in `expected` status.
 */
function cancelActiveProposalsFor(
  targetId: string,
  expected: StudentStatus
): Promise<void> {
  return commitAndEmit(async (tx) => {
    const none = { result: undefined, events: [] as BufferedEvent[] };
    if ((await currentStudentStatus(tx, targetId)) !== expected) {
      return none;
    }
    const cancelled = await tx
      .update(meetup)
      .set({ status: "cancelled" })
      .where(
        and(
          or(eq(meetup.proposerId, targetId), eq(meetup.receiverId, targetId)),
          inArray(meetup.status, ["pending", "confirmed"])
        )
      )
      .returning({
        proposerId: meetup.proposerId,
        receiverId: meetup.receiverId,
      });
    if (cancelled.length === 0) {
      return none;
    }
    const peerIds = [
      ...new Set(
        cancelled.map((p) =>
          p.proposerId === targetId ? p.receiverId : p.proposerId
        )
      ),
    ];
    return {
      result: undefined,
      events: [
        domainEvent("ProposalsCancelledByCascade", { targetId, peerIds }),
      ],
    };
  });
}

const cancelProposalsOnSuspension: Subscriber<"StudentSuspended"> = {
  id: "scheduling.cancelProposalsOnSuspension",
  event: "StudentSuspended",
  handle: (event) => cancelActiveProposalsFor(event.targetId, "suspended"),
};

const cancelProposalsOnRemoval: Subscriber<"StudentRemoved"> = {
  id: "scheduling.cancelProposalsOnRemoval",
  event: "StudentRemoved",
  handle: (event) => cancelActiveProposalsFor(event.targetId, "removed"),
};

// A soft-deleted account is stored as `removed` (terminal), so the same guard
// applies.
const cancelProposalsOnAccountDeleted: Subscriber<"AccountDeleted"> = {
  id: "scheduling.cancelProposalsOnAccountDeleted",
  event: "AccountDeleted",
  handle: (event) => cancelActiveProposalsFor(event.userId, "removed"),
};

/** Every Scheduling cascade, for the outbox relay. No registration side effects. */
export const schedulingSubscribers: SubscriberMap = [
  cancelProposalsOnSuspension,
  cancelProposalsOnRemoval,
  cancelProposalsOnAccountDeleted,
];
