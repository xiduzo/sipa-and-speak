/**
 * Push-notification subscribers for the outbox relay.
 *
 * `notificationSubscribers` is plain data typed with @sip-and-speak/contracts
 * only — this package never imports api. apps/server hands the list to the
 * relay, which awaits each handler and retries it on a throw.
 *
 * Idempotency: delivery is at-least-once and pushes are not deduplicated. A
 * push repeats only if a handler succeeded but its success was not recorded
 * (relay crash, or a handler outliving its lease) — acceptable for now.
 * `dispatch` logs and swallows push-transport failures, so a handler throws
 * (and is retried) only when loading device tokens fails, i.e. before any push
 * went out.
 *
 * NOTE: the proposal cascades (moderation and account deletion) live in the
 * Scheduling context (@sip-and-speak/api, contexts/scheduling/cascades.ts).
 * They record ProposalsCancelledByCascade with peer IDs after cancelling
 * proposals; this package subscribes to that event rather than re-querying the DB.
 */

import type {
  ConversationOpenedEvent,
  DomainEventMap,
  DomainEventName,
  MatchRequestAcceptedEvent,
  MatchRequestDeclinedEvent,
  MatchRequestSentEvent,
  MeetupCancelledEvent,
  MeetupConfirmedEvent,
  MeetupCounterProposedEvent,
  MeetupDeclinedEvent,
  MeetupNotAttendedEvent,
  MeetupProposedEvent,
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
  SubscriberMap,
  SuspensionLiftedEvent,
} from "@sip-and-speak/contracts/events";
import {
  buildConversationOpenedRecipes,
  buildMatchRequestAcceptedRecipes,
  buildMatchRequestDeclinedRecipes,
  buildMatchRequestSentRecipes,
  buildMeetupCancelledRecipes,
  buildMeetupConfirmedRecipes,
  buildMeetupCounterProposedRecipes,
  buildMeetupDeclinedRecipes,
  buildMeetupNotAttendedRecipes,
  buildMeetupProposedRecipes,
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
  event: MatchRequestSentEvent
): Promise<void> {
  await dispatch(buildMatchRequestSentRecipes(event));
}

export async function handleMatchRequestAccepted(
  event: MatchRequestAcceptedEvent
): Promise<void> {
  await dispatch(buildMatchRequestAcceptedRecipes(event));
}

export async function handleMatchRequestDeclined(
  event: MatchRequestDeclinedEvent
): Promise<void> {
  await dispatch(buildMatchRequestDeclinedRecipes(event));
}

async function handleMeetupProposed(event: MeetupProposedEvent): Promise<void> {
  await dispatch(buildMeetupProposedRecipes(event));
}

async function handleMeetupConfirmed(
  event: MeetupConfirmedEvent
): Promise<void> {
  await dispatch(buildMeetupConfirmedRecipes(event));
}

async function handleMeetupCounterProposed(
  event: MeetupCounterProposedEvent
): Promise<void> {
  await dispatch(buildMeetupCounterProposedRecipes(event));
}

async function handleMeetupDeclined(event: MeetupDeclinedEvent): Promise<void> {
  await dispatch(buildMeetupDeclinedRecipes(event));
}

async function handleMeetupCancelled(
  event: MeetupCancelledEvent
): Promise<void> {
  await dispatch(buildMeetupCancelledRecipes(event));
}

async function handleMeetupRescheduleProposed(
  event: MeetupRescheduleProposedEvent
): Promise<void> {
  await dispatch(buildMeetupRescheduleProposedRecipes(event));
}

async function handleMeetupRescheduled(
  event: MeetupRescheduledEvent
): Promise<void> {
  await dispatch(buildMeetupRescheduledRecipes(event));
}

async function handleMeetupRescheduleDeclined(
  event: MeetupRescheduleDeclinedEvent
): Promise<void> {
  await dispatch(buildMeetupRescheduleDeclinedRecipes(event));
}

async function handleSipAndSpeakMomentCompleted(
  event: SipAndSpeakMomentCompletedEvent
): Promise<void> {
  await dispatch(buildSipAndSpeakMomentCompletedRecipes(event));
}

async function handleMeetupNotAttended(
  event: MeetupNotAttendedEvent
): Promise<void> {
  await dispatch(buildMeetupNotAttendedRecipes(event));
}

export async function handleMessagingOptInPrompted(
  event: MessagingOptInPromptedEvent
): Promise<void> {
  await dispatch(buildMessagingOptInPromptedRecipes(event));
}

export async function handleMessagingNudge(
  event: MessagingNudgeNeededEvent
): Promise<void> {
  await dispatch(buildMessagingNudgeRecipes(event));
}

export async function handleConversationOpened(
  event: ConversationOpenedEvent
): Promise<void> {
  await dispatch(buildConversationOpenedRecipes(event));
}

export async function handleMessagingDeclineOutcome(
  event: MessagingDeclineOutcomeEvent
): Promise<void> {
  await dispatch(buildMessagingDeclineOutcomeRecipes(event));
}

export async function handleMessageSent(
  event: MessageSentEvent
): Promise<void> {
  if (event.recipientIsPresent) {
    return;
  }
  await dispatch(buildMessageSentRecipes(event));
}

async function handleStudentWarned(event: StudentWarnedEvent): Promise<void> {
  await dispatch(buildStudentWarnedRecipes(event));
}

async function handleStudentSuspendedNotify(
  event: StudentSuspendedEvent
): Promise<void> {
  await dispatch(buildStudentSuspendedNotifyRecipes(event));
}

async function handleSuspensionLifted(
  event: SuspensionLiftedEvent
): Promise<void> {
  await dispatch(buildSuspensionLiftedRecipes(event));
}

async function handleStudentRemovedNotify(
  event: StudentRemovedEvent
): Promise<void> {
  await dispatch(buildStudentRemovedNotifyRecipes(event));
}

async function handleProposalsCancelledByCascade(
  event: ProposalsCancelledByCascadeEvent
): Promise<void> {
  if (event.peerIds.length === 0) {
    return;
  }
  await dispatch(buildProposalCancelledRecipes(event.peerIds));
}

/** A subscriber with a stable `notifications.<id>` id. */
function on<K extends DomainEventName>(
  event: K,
  id: string,
  handle: (payload: DomainEventMap[K]) => Promise<void>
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
];
