/**
 * Wires domain events to push notifications.
 * Fire-and-forget: errors are logged in the dispatcher, never thrown to callers.
 *
 * NOTE: moderation cascades live in @sip-and-speak/api/contexts/moderation/handlers.ts.
 * That handler emits ProposalsCancelledByCascade with peer IDs after cancelling proposals;
 * this dispatcher subscribes to that event rather than re-querying the DB.
 */

import { domainEvents } from "@sip-and-speak/api/domain-events";
import type {
  ConversationOpenedEvent,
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

const inFlight = new Set<Promise<unknown>>();

/** Keep a handle on every running handler so callers can await them. */
function track(work: Promise<unknown>): void {
  inFlight.add(work);
  work.finally(() => inFlight.delete(work)).catch(() => undefined);
}

/**
 * Resolves when every notification handler started so far has finished.
 * Tests await this instead of sleeping, so no handler outlives its test.
 */
export async function settleNotifications(): Promise<void> {
  if (inFlight.size === 0) {
    return;
  }
  await Promise.allSettled([...inFlight]);
  // Handlers may have started more work while we waited — drain again.
  await settleNotifications();
}

interface Registration {
  fn: (event: never) => void;
  name: string;
}
let registrations: Registration[] = [];

function listen<K extends Parameters<typeof domainEvents.on>[0]>(
  name: K,
  fn: Parameters<typeof domainEvents.on<K>>[1]
): void {
  domainEvents.on(name, fn);
  registrations.push({ name, fn: fn as (event: never) => void });
}

/** Removes the listeners that registerNotificationHandlers added. */
export function unregisterNotificationHandlers(): void {
  for (const { name, fn } of registrations) {
    domainEvents.off(name as never, fn as never);
  }
  registrations = [];
}

/**
 * Subscribes the push handlers. Idempotent: a second call replaces the first
 * registration, so no event is delivered twice.
 */
export function registerNotificationHandlers(): void {
  unregisterNotificationHandlers();
  listen("MatchRequestSent", (event) => track(handleMatchRequestSent(event)));
  listen("MatchRequestAccepted", (event) =>
    track(handleMatchRequestAccepted(event))
  );
  listen("MatchRequestDeclined", (event) =>
    track(handleMatchRequestDeclined(event))
  );
  listen("MeetupProposed", (event) => track(handleMeetupProposed(event)));
  listen("MeetupConfirmed", (event) => track(handleMeetupConfirmed(event)));
  listen("MeetupCounterProposed", (event) =>
    track(handleMeetupCounterProposed(event))
  );
  listen("MeetupDeclined", (event) => track(handleMeetupDeclined(event)));
  listen("MeetupCancelled", (event) => track(handleMeetupCancelled(event)));
  listen("MeetupRescheduleProposed", (event) =>
    track(handleMeetupRescheduleProposed(event))
  );
  listen("MeetupRescheduled", (event) => track(handleMeetupRescheduled(event)));
  listen("MeetupRescheduleDeclined", (event) =>
    track(handleMeetupRescheduleDeclined(event))
  );
  listen("SipAndSpeakMomentCompleted", (event) =>
    track(handleSipAndSpeakMomentCompleted(event))
  );
  listen("MeetupNotAttended", (event) => track(handleMeetupNotAttended(event)));
  listen("MessagingOptInPrompted", (event) =>
    track(handleMessagingOptInPrompted(event))
  );
  listen("MessagingNudgeNeeded", (event) => track(handleMessagingNudge(event)));
  listen("ConversationOpened", (event) =>
    track(handleConversationOpened(event))
  );
  listen("MessagingDeclineOutcome", (event) =>
    track(handleMessagingDeclineOutcome(event))
  );
  listen("MessageSent", (event) => track(handleMessageSent(event)));
  listen("StudentWarned", (event) => track(handleStudentWarned(event)));
  listen("StudentSuspended", (event) =>
    track(handleStudentSuspendedNotify(event))
  );
  listen("SuspensionLifted", (event) => track(handleSuspensionLifted(event)));
  listen("StudentRemoved", (event) => track(handleStudentRemovedNotify(event)));
  listen("ProposalsCancelledByCascade", (event) =>
    track(handleProposalsCancelledByCascade(event))
  );
}
