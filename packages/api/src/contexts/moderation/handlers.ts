/**
 * Moderation cascade subscribers.
 *
 * These react to moderation domain events (StudentSuspended, SuspensionLifted,
 * StudentRemoved) and apply the resulting DB cascades — cancelling active
 * meetup proposals, transitioning conversation state, and adding removed
 * Students' emails to the registration blocklist. They are plain data
 * (`moderationSubscribers`); apps/server hands them to the outbox relay.
 *
 * Each cascade writes through `commitAndEmit`, so cancelling proposals and
 * recording ProposalsCancelledByCascade (with the affected peer IDs, which the
 * notifications package subscribes to) commit together.
 *
 * The proposal cancellation is a deliberate bulk update rather than a per-row
 * `Meetup.cancel` aggregate call: the aggregate's cancel invariants (confirmed
 * only, before the meetup time) are participant rules, while the moderation
 * cascade must also sweep *pending* proposals and past-scheduled rows.
 *
 * Idempotency (the relay delivers at-least-once): every cascade is a status
 * transition filtered on the *from* state, so a repeat finds nothing left to
 * change and records no event. Each cascade also re-checks the Student's
 * CURRENT status first, so a retry that lands after a later moderation action
 * (e.g. a StudentSuspended retry after the suspension was already lifted) does
 * not undo it.
 */

import type {
  StudentRemovedEvent,
  Subscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { conversation } from "@sip-and-speak/db/schema/conversation";
import { meetup } from "@sip-and-speak/db/schema/scheduling";
import { and, eq, inArray, or } from "drizzle-orm";
import type { BufferedEvent, Tx } from "../../unit-of-work";
import { commitAndEmit, domainEvent } from "../../unit-of-work";
import { addEmailToBlocklist } from "./blocklist";

type StudentStatus = "active" | "suspended" | "removed";

async function currentStatus(
  tx: Tx,
  targetId: string
): Promise<StudentStatus | null> {
  const [row] = await tx
    .select({ studentStatus: user.studentStatus })
    .from(user)
    .where(eq(user.id, targetId))
    .limit(1);
  return (row?.studentStatus as StudentStatus | undefined) ?? null;
}

/**
 * Cancel every active (pending or confirmed) meetup proposal the Student is
 * part of and record ProposalsCancelledByCascade with the affected peer IDs —
 * only while the Student is still in `expected` status. Shared by the
 * suspension and removal cascades.
 */
function cancelActiveProposalsFor(
  targetId: string,
  expected: StudentStatus
): Promise<void> {
  return commitAndEmit(async (tx) => {
    const none = { result: undefined, events: [] as BufferedEvent[] };
    if ((await currentStatus(tx, targetId)) !== expected) {
      return none;
    }
    const isActiveProposalOf = and(
      or(eq(meetup.proposerId, targetId), eq(meetup.receiverId, targetId)),
      inArray(meetup.status, ["pending", "confirmed"])
    );
    const cancelled = await tx
      .update(meetup)
      .set({ status: "cancelled" })
      .where(isActiveProposalOf)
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

type ConversationStatus = "open" | "suspended" | "closed";

interface ConversationTransition {
  expected: StudentStatus;
  from: ConversationStatus;
  logMessage: string;
  to: ConversationStatus;
}

/**
 * Transition every conversation the Student is part of from `from` to `to`,
 * while the Student is still in `expected` status. Parameterises the three
 * conversation cascades:
 *   - StudentSuspended:  open → suspended
 *   - SuspensionLifted:  suspended → open
 *   - StudentRemoved:    open → closed
 */
function transitionConversations(
  targetId: string,
  { expected, from, to, logMessage }: ConversationTransition
): Promise<void> {
  return commitAndEmit(async (tx) => {
    if ((await currentStatus(tx, targetId)) !== expected) {
      return { result: undefined, events: [] };
    }
    const affected = await tx
      .update(conversation)
      .set({ status: to })
      .where(
        and(
          or(
            eq(conversation.user1Id, targetId),
            eq(conversation.user2Id, targetId)
          ),
          eq(conversation.status, from)
        )
      )
      .returning({ id: conversation.id });
    if (affected.length > 0) {
      console.info(`[moderation] ${logMessage}`, {
        targetId,
        count: affected.length,
      });
    }
    return { result: undefined, events: [] };
  });
}

// #109 — Block removed Student's email from re-registration. Idempotent via
// `onConflictDoNothing` in addEmailToBlocklist.
async function blocklistRemovedEmail(
  event: StudentRemovedEvent
): Promise<void> {
  const [row] = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, event.targetId))
    .limit(1);
  if (row?.email) {
    await addEmailToBlocklist(row.email);
  }
}

const cancelProposalsOnSuspension: Subscriber<"StudentSuspended"> = {
  id: "moderation.cancelProposalsOnSuspension",
  event: "StudentSuspended",
  handle: (event) => cancelActiveProposalsFor(event.targetId, "suspended"),
};

// If both Students in a shared conversation were suspended and only one is
// lifted later, the conversation re-opens even though the other party is still
// suspended. The per-send guard on user.studentStatus catches that case at
// message time.
const suspendConversations: Subscriber<"StudentSuspended"> = {
  id: "moderation.suspendConversations",
  event: "StudentSuspended",
  handle: (event) =>
    transitionConversations(event.targetId, {
      expected: "suspended",
      from: "open",
      to: "suspended",
      logMessage: "Suspended conversations on student suspension",
    }),
};

const reopenConversationsOnLift: Subscriber<"SuspensionLifted"> = {
  id: "moderation.reopenConversationsOnLift",
  event: "SuspensionLifted",
  handle: (event) =>
    transitionConversations(event.targetId, {
      expected: "active",
      from: "suspended",
      to: "open",
      logMessage: "Re-opened conversations on suspension lift",
    }),
};

const cancelProposalsOnRemoval: Subscriber<"StudentRemoved"> = {
  id: "moderation.cancelProposalsOnRemoval",
  event: "StudentRemoved",
  handle: (event) => cancelActiveProposalsFor(event.targetId, "removed"),
};

const closeConversationsOnRemoval: Subscriber<"StudentRemoved"> = {
  id: "moderation.closeConversationsOnRemoval",
  event: "StudentRemoved",
  handle: (event) =>
    transitionConversations(event.targetId, {
      expected: "removed",
      from: "open",
      to: "closed",
      logMessage: "Closed conversations on removal",
    }),
};

const blocklistOnRemoval: Subscriber<"StudentRemoved"> = {
  id: "moderation.blocklistRemovedEmail",
  event: "StudentRemoved",
  handle: blocklistRemovedEmail,
};

/** Every moderation cascade, for the outbox relay. No registration side effects. */
export const moderationSubscribers: SubscriberMap = [
  cancelProposalsOnSuspension,
  suspendConversations,
  reopenConversationsOnLift,
  cancelProposalsOnRemoval,
  closeConversationsOnRemoval,
  blocklistOnRemoval,
];
