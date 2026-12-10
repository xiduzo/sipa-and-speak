/**
 * Conversation's reactions to other contexts' events: move a Student's
 * conversations between open / suspended / closed when Moderation suspends,
 * lifts or removes them, or when Identity records that they deleted their
 * account. Conversation owns the conversation table, so it owns these writes
 * (ADR-0005). They are plain data (`conversationSubscribers`); apps/server
 * hands them to the outbox relay.
 *
 * Idempotency (the relay delivers at-least-once): every cascade is a status
 * transition filtered on the *from* state, so a repeat finds nothing left to
 * change. Each cascade also re-checks the Student's CURRENT status first, so a
 * retry that lands after a later moderation action (e.g. a StudentSuspended
 * retry after the suspension was already lifted) does not undo it.
 */

import type {
  Subscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";
import { conversation } from "@sip-and-speak/db/schema/conversation";
import { and, eq, or } from "drizzle-orm";
import type { StudentStatus } from "../../lib/student-status";
import { currentStudentStatus } from "../../lib/student-status";
import { commitAndEmit } from "../../unit-of-work";

type ConversationStatus = "open" | "suspended" | "closed";

interface ConversationTransition {
  expected: StudentStatus;
  from: ConversationStatus;
  logMessage: string;
  to: ConversationStatus;
}

/**
 * Transition every conversation the Student is part of from `from` to `to`,
 * while the Student is still in `expected` status. Parameterises the
 * conversation cascades:
 *   - StudentSuspended:  open → suspended
 *   - SuspensionLifted:  suspended → open
 *   - StudentRemoved:    open → closed
 *   - AccountDeleted:    open → closed
 */
function transitionConversations(
  targetId: string,
  { expected, from, to, logMessage }: ConversationTransition
): Promise<void> {
  return commitAndEmit(async (tx) => {
    if ((await currentStudentStatus(tx, targetId)) !== expected) {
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
      console.info(`[conversation] ${logMessage}`, {
        targetId,
        count: affected.length,
      });
    }
    return { result: undefined, events: [] };
  });
}

// If both Students in a shared conversation were suspended and only one is
// lifted later, the conversation re-opens even though the other party is still
// suspended. The per-send guard on user.studentStatus catches that case at
// message time.
const suspendConversations: Subscriber<"StudentSuspended"> = {
  id: "conversation.suspendConversations",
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
  id: "conversation.reopenConversationsOnLift",
  event: "SuspensionLifted",
  handle: (event) =>
    transitionConversations(event.targetId, {
      expected: "active",
      from: "suspended",
      to: "open",
      logMessage: "Re-opened conversations on suspension lift",
    }),
};

const closeConversationsOnRemoval: Subscriber<"StudentRemoved"> = {
  id: "conversation.closeConversationsOnRemoval",
  event: "StudentRemoved",
  handle: (event) =>
    transitionConversations(event.targetId, {
      expected: "removed",
      from: "open",
      to: "closed",
      logMessage: "Closed conversations on removal",
    }),
};

// History stays; the conversations only become read-only. A soft-deleted
// account is stored as `removed` (terminal), so the removal guard applies.
const closeConversationsOnAccountDeleted: Subscriber<"AccountDeleted"> = {
  id: "conversation.closeConversationsOnAccountDeleted",
  event: "AccountDeleted",
  handle: (event) =>
    transitionConversations(event.userId, {
      expected: "removed",
      from: "open",
      to: "closed",
      logMessage: "Closed conversations on account deletion",
    }),
};

/** Every Conversation cascade, for the outbox relay. No registration side effects. */
export const conversationSubscribers: SubscriberMap = [
  suspendConversations,
  reopenConversationsOnLift,
  closeConversationsOnRemoval,
  closeConversationsOnAccountDeleted,
];
