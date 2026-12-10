import type {
  AttendancePromptDueEvent,
  ConversationOpenedEvent,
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
  SipAndSpeakMomentCompletedEvent,
  StudentRemovedEvent,
  StudentSuspendedEvent,
  StudentWarnedEvent,
  SuspensionLiftedEvent,
} from "@sip-and-speak/contracts/events";
import type { PushData } from "@sip-and-speak/contracts/push";
import type { Recipe } from "./recipe";

function buildMatchRequestNotificationBody(
  requesterName: string,
  offeredLanguage: string | null,
  targetedLanguage: string | null
): string {
  if (offeredLanguage && targetedLanguage) {
    return `${requesterName} wants to meet you — speaks ${offeredLanguage}, learning ${targetedLanguage}`;
  }
  return `${requesterName} wants to meet you`;
}

export function buildMatchRequestSentRecipes(
  event: MatchRequestSentEvent
): Recipe[] {
  return [
    {
      recipientId: event.receiverId,
      title: "New match request",
      body: buildMatchRequestNotificationBody(
        event.requesterName,
        event.offeredLanguage,
        event.targetedLanguage
      ),
      data: {
        type: "match_request",
        matchRequestId: event.matchRequestId,
        requesterId: event.requesterId,
      } satisfies PushData,
    },
  ];
}

export function buildMatchRequestAcceptedRecipes(
  event: MatchRequestAcceptedEvent
): Recipe[] {
  return [
    {
      recipientId: event.requesterId,
      title: "Your match request was accepted!",
      body: `${event.receiverName} accepted your request`,
      data: {
        matchRequestId: event.matchRequestId,
        matchedWithUserId: event.receiverId,
        partnerName: event.receiverName,
        type: "match_accepted",
      } satisfies PushData,
      category: "match_accepted",
    },
  ];
}

export function buildMatchRequestDeclinedRecipes(
  event: MatchRequestDeclinedEvent
): Recipe[] {
  return [
    {
      recipientId: event.requesterId,
      title: "Your match request was not accepted",
      body: "Keep exploring — there are more compatible Students waiting",
      data: {
        matchRequestId: event.matchRequestId,
        type: "match_declined",
      } satisfies PushData,
    },
  ];
}

export function buildMeetupProposedRecipes(
  event: MeetupProposedEvent
): Recipe[] {
  return [
    {
      recipientId: event.receiverId,
      title: "New meetup proposal",
      body: `${event.venueName} · ${event.date} at ${event.time}`,
      data: {
        meetupId: event.meetupId,
        type: "meetup_proposed",
      } satisfies PushData,
    },
  ];
}

export function buildMeetupConfirmedRecipes(
  event: MeetupConfirmedEvent
): Recipe[] {
  const body = `${event.venueName} · ${event.date} at ${event.time}`;
  const data = {
    meetupId: event.meetupId,
    type: "meetup_confirmed",
    venueName: event.venueName,
    date: event.date,
    time: event.time,
  } satisfies PushData;
  return [
    {
      recipientId: event.proposerId,
      title: "Meetup confirmed! 🎉",
      body,
      data,
    },
    {
      recipientId: event.receiverId,
      title: "Meetup confirmed! 🎉",
      body,
      data,
    },
  ];
}

export function buildMeetupCounterProposedRecipes(
  event: MeetupCounterProposedEvent
): Recipe[] {
  return [
    {
      recipientId: event.newReceiverId,
      title: `Counter-proposal received (round ${event.round})`,
      body: `${event.venueName} · ${event.date} at ${event.time}`,
      data: {
        meetupId: event.meetupId,
        type: "meetup_counter_proposed",
        round: event.round,
      } satisfies PushData,
    },
  ];
}

export function buildMeetupDeclinedRecipes(
  event: MeetupDeclinedEvent
): Recipe[] {
  const body = "The proposal was declined — you can start a fresh proposal";
  const data = {
    meetupId: event.meetupId,
    type: "meetup_declined",
  } satisfies PushData;
  return [
    {
      recipientId: event.proposerId,
      title: "Meetup proposal declined",
      body,
      data,
    },
    {
      recipientId: event.receiverId,
      title: "Meetup proposal declined",
      body,
      data,
    },
  ];
}

export function buildMeetupCancelledRecipes(
  event: MeetupCancelledEvent
): Recipe[] {
  return [
    {
      recipientId: event.otherStudentId,
      title: "Meetup cancelled",
      body: "Your partner cancelled the meetup — you can start a fresh proposal",
      data: {
        meetupId: event.meetupId,
        type: "meetup_cancelled",
      } satisfies PushData,
    },
  ];
}

export function buildMeetupRescheduleProposedRecipes(
  event: MeetupRescheduleProposedEvent
): Recipe[] {
  return [
    {
      recipientId: event.receiverId,
      title: "Reschedule request",
      body: `Your partner wants to move your meetup to ${event.venueName} · ${event.date} at ${event.time}`,
      data: {
        meetupId: event.meetupId,
        type: "meetup_reschedule_proposed",
      } satisfies PushData,
    },
  ];
}

export function buildMeetupRescheduledRecipes(
  event: MeetupRescheduledEvent
): Recipe[] {
  const body = `New details: ${event.venueName} · ${event.newDate} at ${event.newTime}`;
  const data = {
    meetupId: event.meetupId,
    type: "meetup_rescheduled",
  } satisfies PushData;
  return [
    { recipientId: event.proposerId, title: "Meetup rescheduled", body, data },
    { recipientId: event.receiverId, title: "Meetup rescheduled", body, data },
  ];
}

export function buildMeetupRescheduleDeclinedRecipes(
  event: MeetupRescheduleDeclinedEvent
): Recipe[] {
  const body = `Original meetup stands: ${event.venueName} · ${event.originalDate} at ${event.originalTime}`;
  const data = {
    meetupId: event.meetupId,
    type: "meetup_reschedule_declined",
  } satisfies PushData;
  return [
    { recipientId: event.proposerId, title: "Reschedule declined", body, data },
    { recipientId: event.receiverId, title: "Reschedule declined", body, data },
  ];
}

export function buildSipAndSpeakMomentCompletedRecipes(
  event: SipAndSpeakMomentCompletedEvent
): Recipe[] {
  const body = "You both attended — congratulations on your connection!";
  const data = {
    meetupId: event.meetupId,
    type: "sip_and_speak_moment_completed",
  } satisfies PushData;
  return [
    {
      recipientId: event.studentAId,
      title: "Your S&S moment is complete! 🎉",
      body,
      data,
    },
    {
      recipientId: event.studentBId,
      title: "Your S&S moment is complete! 🎉",
      body,
      data,
    },
  ];
}

export function buildMeetupNotAttendedRecipes(
  event: MeetupNotAttendedEvent
): Recipe[] {
  const body =
    "The meetup was marked as not attended — you can schedule a new one";
  const data = {
    meetupId: event.meetupId,
    type: "meetup_not_attended",
  } satisfies PushData;
  return [
    { recipientId: event.studentAId, title: "Meetup not attended", body, data },
    { recipientId: event.studentBId, title: "Meetup not attended", body, data },
  ];
}

export function buildMessagingOptInPromptedRecipes(
  event: MessagingOptInPromptedEvent
): Recipe[] {
  const data = {
    meetupId: event.meetupId,
    type: "messaging_opt_in",
    deepLink: `/messaging/opt-in/${event.meetupId}`,
  } satisfies PushData;
  return [
    {
      recipientId: event.studentAId,
      title: "Want to keep in touch?",
      body: `${event.studentBName} completed a S&S moment with you — would you like to message them?`,
      data,
    },
    {
      recipientId: event.studentBId,
      title: "Want to keep in touch?",
      body: `${event.studentAName} completed a S&S moment with you — would you like to message them?`,
      data,
    },
  ];
}

export function buildMessagingNudgeRecipes(
  event: MessagingNudgeNeededEvent
): Recipe[] {
  return [
    {
      recipientId: event.pendingStudentId,
      title: "Your match wants to message you!",
      body: `${event.acceptingStudentName} accepted messaging — let them know if you're in!`,
      data: {
        meetupId: event.meetupId,
        type: "messaging_nudge",
        deepLink: `/messaging/opt-in/${event.meetupId}`,
      } satisfies PushData,
    },
  ];
}

export function buildConversationOpenedRecipes(
  event: ConversationOpenedEvent
): Recipe[] {
  const data = {
    conversationId: event.conversationId,
    meetupId: event.meetupId,
    type: "conversation_opened",
    deepLink: `/conversations/${event.conversationId}`,
  } satisfies PushData;
  return [
    {
      recipientId: event.studentAId,
      title: "Your messaging channel is open!",
      body: `${event.studentBName} also accepted — you can now message each other.`,
      data,
    },
    {
      recipientId: event.studentBId,
      title: "Your messaging channel is open!",
      body: `${event.studentAName} also accepted — you can now message each other.`,
      data,
    },
  ];
}

export function buildMessagingDeclineOutcomeRecipes(
  event: MessagingDeclineOutcomeEvent
): Recipe[] {
  const body = "One of you decided not to connect via messages — that's OK!";
  const data = {
    meetupId: event.meetupId,
    type: "messaging_decline_outcome",
  } satisfies PushData;
  return [
    {
      recipientId: event.studentAId,
      title: "Messaging not available",
      body,
      data,
    },
    {
      recipientId: event.studentBId,
      title: "Messaging not available",
      body,
      data,
    },
  ];
}

export function buildMessageSentRecipes(event: MessageSentEvent): Recipe[] {
  return [
    {
      recipientId: event.recipientId,
      title: event.senderName,
      body: "sent you a message",
      data: {
        conversationId: event.conversationId,
        senderId: event.senderId,
        type: "message_received",
      } satisfies PushData,
    },
  ];
}

export function buildStudentWarnedRecipes(event: StudentWarnedEvent): Recipe[] {
  return [
    {
      recipientId: event.targetId,
      title: "Moderation notice",
      body: "A formal warning has been recorded on your account. Please review the community guidelines.",
      data: { flagId: event.flagId, type: "student_warned" } satisfies PushData,
    },
  ];
}

export function buildStudentSuspendedNotifyRecipes(
  event: StudentSuspendedEvent
): Recipe[] {
  return [
    {
      recipientId: event.targetId,
      title: "Account suspended",
      body: "Your account has been temporarily suspended. You will not be able to participate until the suspension is lifted.",
      data: {
        flagId: event.flagId,
        type: "student_suspended",
      } satisfies PushData,
    },
  ];
}

export function buildSuspensionLiftedRecipes(
  event: SuspensionLiftedEvent
): Recipe[] {
  return [
    {
      recipientId: event.targetId,
      title: "Suspension lifted",
      body: "Your suspension has been lifted. You can now participate in Sip & Speak again.",
      data: { type: "suspension_lifted" } satisfies PushData,
    },
  ];
}

export function buildStudentRemovedNotifyRecipes(
  event: StudentRemovedEvent
): Recipe[] {
  return [
    {
      recipientId: event.targetId,
      title: "Your account has been removed",
      body: "Your Sip & Speak account has been permanently removed. You can no longer access the platform.",
      data: { type: "student_removed" } satisfies PushData,
    },
  ];
}

export function buildProposalCancelledRecipes(peerIds: string[]): Recipe[] {
  return peerIds.map((peerId) => ({
    recipientId: peerId,
    title: "Meetup proposal cancelled",
    body: "Your meetup proposal has been cancelled.",
    data: { type: "proposal_cancelled" } satisfies PushData,
  }));
}

// ── Time-based pushes (job handlers record the events) ─────────────────────────

export function buildMeetupReminderRecipes(
  event: MeetupReminderDueEvent
): Recipe[] {
  const body = `Tomorrow: ${event.venueName} · ${event.date} at ${event.time}`;
  const data = {
    meetupId: event.meetupId,
    type: "meetup_reminder",
  } satisfies PushData;
  return [event.studentAId, event.studentBId].map((recipientId) => ({
    recipientId,
    title: "Your meetup is coming up ☕",
    body,
    data,
  }));
}

export function buildAttendancePromptRecipes(
  event: AttendancePromptDueEvent
): Recipe[] {
  const data = {
    meetupId: event.meetupId,
    type: "meetup_attendance_prompt",
  } satisfies PushData;
  return event.studentIds.map((recipientId) => ({
    recipientId,
    title: "How did your meetup go?",
    body: "Let us know whether you met — it only takes a tap",
    data,
  }));
}

export function buildMeetupExpiredRecipes(event: MeetupExpiredEvent): Recipe[] {
  return [
    {
      recipientId: event.proposerId,
      title: "Your meetup proposal expired",
      body: "Your partner did not answer in time — you can propose again",
      data: {
        meetupId: event.meetupId,
        type: "meetup_proposal_expired",
      } satisfies PushData,
    },
  ];
}

export function buildMatchRequestExpiredRecipes(
  event: MatchRequestExpiredEvent
): Recipe[] {
  return [
    {
      recipientId: event.requesterId,
      title: "Your match request expired",
      body: "No answer this time — there are more Students to meet",
      data: {
        matchRequestId: event.matchRequestId,
        type: "match_request_expired",
      } satisfies PushData,
    },
  ];
}
