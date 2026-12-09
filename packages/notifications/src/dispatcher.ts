/**
 * Push-notification subscribers for the outbox relay.
 *
 * `notificationSubscribers` is plain data typed with @sip-and-speak/contracts
 * only — this package never imports api. apps/server hands the list to the
 * relay, which awaits each handler and retries it on a throw.
 *
 * Retries: `dispatch` THROWS on a transient push failure (network error,
 * Expo 5xx / 429) so the relay retries the subscriber with backoff; other
 * transport failures are logged. Each handler passes the outbox `eventId`, so
 * a retry in the same worker process skips the messages that already went out.
 * Across a worker restart delivery is at-least-once: a push can repeat.
 *
 * NOTE: the proposal cascades (moderation and account deletion) live in the
 * Scheduling context (@sip-and-speak/api, contexts/scheduling/cascades.ts).
 * They record ProposalsCancelledByCascade with peer IDs after cancelling
 * proposals; this package subscribes to that event rather than re-querying the DB.
 */

import type {
  AttendancePromptDueEvent,
  ConversationOpenedEvent,
  DomainEventMap,
  DomainEventName,
  MatchRequestAcceptedEvent,
  MatchRequestDeclinedEvent,
  MatchRequestExpiredEvent,
  MatchRequestSentEvent,
  MeetupCancelledEvent,
  MeetupConfirmedEvent,
  MeetupCounterProposedEvent,
  MeetupDeclinedEvent,
  MeetupExpiredEvent,
  MeetupNotAttendedEvent,
  MeetupProposedEvent,
  MeetupReminderDueEvent,
  MeetupRescheduleDeclinedEvent,
  MeetupRescheduledEvent,
  MeetupRescheduleProposedEvent,
  MessageSentEvent,
  MessagingDeclineOutcomeEvent,
  MessagingNudgeNeededEvent,
  MessagingOptInPromptedEvent,
  ProposalsCancelledByCascadeEvent,
  SipAndSpeakMomentCompletedEvent,
  StudentRemovedEvent,
  StudentSuspendedEvent,
  StudentWarnedEvent,
  Subscriber,
  SubscriberContext,
  SubscriberMap,
  SuspensionLiftedEvent,
} from "@sip-and-speak/contracts/events";
import {
  buildAttendancePromptRecipes,
  buildConversationOpenedRecipes,
  buildMatchRequestAcceptedRecipes,
  buildMatchRequestDeclinedRecipes,
  buildMatchRequestExpiredRecipes,
  buildMatchRequestSentRecipes,
  buildMeetupCancelledRecipes,
  buildMeetupConfirmedRecipes,
  buildMeetupCounterProposedRecipes,
  buildMeetupDeclinedRecipes,
  buildMeetupExpiredRecipes,
  buildMeetupNotAttendedRecipes,
  buildMeetupProposedRecipes,
  buildMeetupReminderRecipes,
  buildMeetupRescheduleDeclinedRecipes,
  buildMeetupRescheduledRecipes,
  buildMeetupRescheduleProposedRecipes,
  buildMessageSentRecipes,
  buildMessagingDeclineOutcomeRecipes,
  buildMessagingNudgeRecipes,
  buildMessagingOptInPromptedRecipes,
  buildProposalCancelledRecipes,
  buildSipAndSpeakMomentCompletedRecipes,
  buildStudentRemovedNotifyRecipes,
  buildStudentSuspendedNotifyRecipes,
  buildStudentWarnedRecipes,
  buildSuspensionLiftedRecipes,
} from "./builders";
import { dispatch } from "./recipe";

export async function handleMatchRequestSent(
  event: MatchRequestSentEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMatchRequestSentRecipes(event), {
    eventId: ctx?.eventId,
  });
}

export async function handleMatchRequestAccepted(
  event: MatchRequestAcceptedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMatchRequestAcceptedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

export async function handleMatchRequestDeclined(
  event: MatchRequestDeclinedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMatchRequestDeclinedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupProposed(
  event: MeetupProposedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupProposedRecipes(event), { eventId: ctx?.eventId });
}

async function handleMeetupConfirmed(
  event: MeetupConfirmedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupConfirmedRecipes(event), { eventId: ctx?.eventId });
}

async function handleMeetupCounterProposed(
  event: MeetupCounterProposedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupCounterProposedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupDeclined(
  event: MeetupDeclinedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupDeclinedRecipes(event), { eventId: ctx?.eventId });
}

async function handleMeetupCancelled(
  event: MeetupCancelledEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupCancelledRecipes(event), { eventId: ctx?.eventId });
}

async function handleMeetupRescheduleProposed(
  event: MeetupRescheduleProposedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupRescheduleProposedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupRescheduled(
  event: MeetupRescheduledEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupRescheduledRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupRescheduleDeclined(
  event: MeetupRescheduleDeclinedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupRescheduleDeclinedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleSipAndSpeakMomentCompleted(
  event: SipAndSpeakMomentCompletedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildSipAndSpeakMomentCompletedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupNotAttended(
  event: MeetupNotAttendedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupNotAttendedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

export async function handleMessagingOptInPrompted(
  event: MessagingOptInPromptedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMessagingOptInPromptedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

export async function handleMessagingNudge(
  event: MessagingNudgeNeededEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMessagingNudgeRecipes(event), { eventId: ctx?.eventId });
}

export async function handleConversationOpened(
  event: ConversationOpenedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildConversationOpenedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

export async function handleMessagingDeclineOutcome(
  event: MessagingDeclineOutcomeEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMessagingDeclineOutcomeRecipes(event), {
    eventId: ctx?.eventId,
  });
}

export async function handleMessageSent(
  event: MessageSentEvent,
  ctx?: SubscriberContext
): Promise<void> {
  if (event.recipientIsPresent) {
    return;
  }
  await dispatch(buildMessageSentRecipes(event), { eventId: ctx?.eventId });
}

async function handleStudentWarned(
  event: StudentWarnedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildStudentWarnedRecipes(event), { eventId: ctx?.eventId });
}

async function handleStudentSuspendedNotify(
  event: StudentSuspendedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildStudentSuspendedNotifyRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleSuspensionLifted(
  event: SuspensionLiftedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildSuspensionLiftedRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleStudentRemovedNotify(
  event: StudentRemovedEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildStudentRemovedNotifyRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleProposalsCancelledByCascade(
  event: ProposalsCancelledByCascadeEvent,
  ctx?: SubscriberContext
): Promise<void> {
  if (event.peerIds.length === 0) {
    return;
  }
  await dispatch(buildProposalCancelledRecipes(event.peerIds), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupReminderDue(
  event: MeetupReminderDueEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupReminderRecipes(event), { eventId: ctx?.eventId });
}

async function handleAttendancePromptDue(
  event: AttendancePromptDueEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildAttendancePromptRecipes(event), {
    eventId: ctx?.eventId,
  });
}

async function handleMeetupExpired(
  event: MeetupExpiredEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMeetupExpiredRecipes(event), { eventId: ctx?.eventId });
}

async function handleMatchRequestExpired(
  event: MatchRequestExpiredEvent,
  ctx?: SubscriberContext
): Promise<void> {
  await dispatch(buildMatchRequestExpiredRecipes(event), {
    eventId: ctx?.eventId,
  });
}

/** A subscriber with a stable `notifications.<id>` id. */
function on<K extends DomainEventName>(
  event: K,
  id: string,
  handle: (payload: DomainEventMap[K], ctx: SubscriberContext) => Promise<void>
): Subscriber<K> {
  return { id: `notifications.${id}`, event, handle };
}

/** Every push-notification reaction, for the outbox relay. */
export const notificationSubscribers: SubscriberMap = [
  on("MatchRequestSent", "matchRequestSent", handleMatchRequestSent),
  on(
    "MatchRequestAccepted",
    "matchRequestAccepted",
    handleMatchRequestAccepted
  ),
  on(
    "MatchRequestDeclined",
    "matchRequestDeclined",
    handleMatchRequestDeclined
  ),
  on("MeetupProposed", "meetupProposed", handleMeetupProposed),
  on("MeetupConfirmed", "meetupConfirmed", handleMeetupConfirmed),
  on(
    "MeetupCounterProposed",
    "meetupCounterProposed",
    handleMeetupCounterProposed
  ),
  on("MeetupDeclined", "meetupDeclined", handleMeetupDeclined),
  on("MeetupCancelled", "meetupCancelled", handleMeetupCancelled),
  on(
    "MeetupRescheduleProposed",
    "meetupRescheduleProposed",
    handleMeetupRescheduleProposed
  ),
  on("MeetupRescheduled", "meetupRescheduled", handleMeetupRescheduled),
  on(
    "MeetupRescheduleDeclined",
    "meetupRescheduleDeclined",
    handleMeetupRescheduleDeclined
  ),
  on(
    "SipAndSpeakMomentCompleted",
    "sipAndSpeakMomentCompleted",
    handleSipAndSpeakMomentCompleted
  ),
  on("MeetupNotAttended", "meetupNotAttended", handleMeetupNotAttended),
  on(
    "MessagingOptInPrompted",
    "messagingOptInPrompted",
    handleMessagingOptInPrompted
  ),
  on("MessagingNudgeNeeded", "messagingNudgeNeeded", handleMessagingNudge),
  on("ConversationOpened", "conversationOpened", handleConversationOpened),
  on(
    "MessagingDeclineOutcome",
    "messagingDeclineOutcome",
    handleMessagingDeclineOutcome
  ),
  on("MessageSent", "messageSent", handleMessageSent),
  on("StudentWarned", "studentWarned", handleStudentWarned),
  on("StudentSuspended", "studentSuspended", handleStudentSuspendedNotify),
  on("SuspensionLifted", "suspensionLifted", handleSuspensionLifted),
  on("StudentRemoved", "studentRemoved", handleStudentRemovedNotify),
  on(
    "ProposalsCancelledByCascade",
    "proposalsCancelledByCascade",
    handleProposalsCancelledByCascade
  ),
  on("MeetupReminderDue", "meetupReminderDue", handleMeetupReminderDue),
  on("AttendancePromptDue", "attendancePromptDue", handleAttendancePromptDue),
  on("MeetupExpired", "meetupExpired", handleMeetupExpired),
  on("MatchRequestExpired", "matchRequestExpired", handleMatchRequestExpired),
];
