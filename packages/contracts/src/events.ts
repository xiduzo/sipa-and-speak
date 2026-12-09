/**
 * Domain event payloads. The api package records them in the transactional
 * outbox (`commitAndEmit`) and its relay delivers them to `Subscriber`s;
 * notifications and other contexts provide subscribers. Pure types: no runtime
 * code lives here.
 */

export interface LanguageProfileUpdatedEvent {
  changedAt: Date;
  userId: string;
}

export interface InterestProfileUpdatedEvent {
  changedAt: Date;
  userId: string;
}

export interface ProfileCompletedEvent {
  completedAt: Date;
  userId: string;
}

export interface MatchRequestSentEvent {
  matchRequestId: string;
  offeredLanguage: string | null;
  receiverId: string;
  requesterId: string;
  requesterName: string;
  sentAt: Date;
  targetedLanguage: string | null;
}

export interface MatchRequestAcceptedEvent {
  acceptedAt: Date;
  matchRequestId: string;
  receiverId: string;
  receiverName: string;
  requesterId: string;
}

export interface MatchRequestDeclinedEvent {
  declinedAt: Date;
  matchRequestId: string;
  receiverId: string;
  requesterId: string;
}

export interface MeetupProposedEvent {
  date: string;
  meetupId: string;
  proposedAt: Date;
  proposerId: string;
  receiverId: string;
  /** The proposed meetup instant (UTC). `date`/`time` are its display form. */
  scheduledAt: Date;
  time: string;
  venueName: string;
}

export interface MeetupConfirmedEvent {
  confirmedAt: Date;
  date: string;
  meetupId: string;
  proposerId: string;
  receiverId: string;
  /** The confirmed meetup instant (UTC). `date`/`time` are its display form. */
  scheduledAt: Date;
  time: string;
  venueName: string;
}

export interface MeetupCounterProposedEvent {
  counterProposedAt: Date;
  date: string;
  meetupId: string;
  /** The student who just counter-proposed (new proposer after role swap) */
  newProposerId: string;
  /** The student who must now respond (new receiver after role swap) */
  newReceiverId: string;
  round: number;
  /** The counter-proposed meetup instant (UTC). */
  scheduledAt: Date;
  time: string;
  venueName: string;
}

export interface MeetupDeclinedEvent {
  declinedAt: Date;
  meetupId: string;
  proposerId: string;
  receiverId: string;
}

export interface MeetupCancelledEvent {
  cancelledAt: Date;
  cancelledById: string;
  meetupId: string;
  otherStudentId: string;
}

/**
 * Emitted when a proposer retracts a still-pending proposal. Distinct from
 * `MeetupCancelled` (which applies only to confirmed bookings) so consumers can
 * treat a withdrawn never-confirmed proposal differently — notably, the
 * receiver is not notified of a "cancelled meetup".
 */
export interface MeetupWithdrawnEvent {
  meetupId: string;
  receiverId: string;
  withdrawnAt: Date;
  withdrawnById: string;
}

export interface MeetupRescheduleProposedEvent {
  date: string;
  meetupId: string;
  proposedAt: Date;
  proposerId: string;
  receiverId: string;
  time: string;
  venueId: string;
  venueName: string;
}

export interface MeetupRescheduledEvent {
  meetupId: string;
  newDate: string;
  /** The new meetup instant (UTC). `newDate`/`newTime` are its display form. */
  newScheduledAt: Date;
  newTime: string;
  proposerId: string;
  receiverId: string;
  rescheduledAt: Date;
  venueName: string;
}

export interface MeetupRescheduleDeclinedEvent {
  declinedAt: Date;
  meetupId: string;
  originalDate: string;
  originalTime: string;
  proposerId: string;
  receiverId: string;
  venueName: string;
}

export interface AttendanceReportedEvent {
  attended: boolean;
  meetupId: string;
  partnerId: string;
  reportedAt: Date;
  reportId: string;
  studentId: string;
}

export interface SipAndSpeakMomentCompletedEvent {
  completedAt: Date;
  meetupId: string;
  studentAId: string;
  studentBId: string;
}

export interface MeetupNotAttendedEvent {
  meetupId: string;
  recordedAt: Date;
  studentAId: string;
  studentBId: string;
}

export interface MessagingOptInPromptedEvent {
  meetupId: string;
  promptedAt: Date;
  studentAId: string;
  studentAName: string;
  studentBId: string;
  studentBName: string;
}

export interface MessagingAcceptedEvent {
  meetupId: string;
  partnerId: string;
  respondedAt: Date;
  studentId: string;
}

export interface MessagingDeclinedEvent {
  meetupId: string;
  partnerId: string;
  respondedAt: Date;
  studentId: string;
}

export interface ConversationOpenedEvent {
  conversationId: string;
  meetupId: string;
  openedAt: Date;
  studentAId: string;
  studentAName: string;
  studentBId: string;
  studentBName: string;
}

export interface MessagingDeclineOutcomeEvent {
  meetupId: string;
  studentAId: string;
  studentBId: string;
}

export interface MessagingNudgeNeededEvent {
  /** The student who accepted and triggered the nudge */
  acceptingStudentId: string;
  acceptingStudentName: string;
  meetupId: string;
  /** The student who has not yet responded and should receive the nudge */
  pendingStudentId: string;
}

export interface MessageSentEvent {
  conversationId: string;
  recipientId: string;
  recipientIsPresent: boolean;
  senderId: string;
  senderName: string;
}

export interface StudentFlaggedEvent {
  flaggedAt: Date;
  flagId: string;
  reason: string;
  reporterId: string;
  targetId: string;
}

// #90
export interface StudentWarnedEvent {
  flagId: string;
  moderatorId: string;
  targetId: string;
  warnedAt: Date;
}

// #100
export interface StudentSuspendedEvent {
  // null when a Moderator suspends a Student directly from the admin Users list
  // (i.e. not by resolving a specific report). Cascade handlers ignore flagId.
  flagId: string | null;
  moderatorId: string;
  suspendedAt: Date;
  targetId: string;
}

// #105
export interface SuspensionLiftedEvent {
  liftedAt: Date;
  moderatorId: string;
  targetId: string;
}

// #108
export interface StudentRemovedEvent {
  // null when a Moderator removes a Student directly from the admin Users list
  // (i.e. not by resolving a specific report). Cascade handlers ignore flagId.
  flagId: string | null;
  moderatorId: string;
  removedAt: Date;
  targetId: string;
}

// ── Time-based events, recorded by job handlers (packages/api/src/jobs) ──

// Scheduling: 24 h before a confirmed meetup. Both students get a reminder.
export interface MeetupReminderDueEvent {
  date: string;
  meetupId: string;
  scheduledAt: Date;
  studentAId: string;
  studentBId: string;
  time: string;
  venueName: string;
}

// Scheduling: 2 h after a confirmed meetup. `studentIds` are the participants
// who have not reported attendance yet.
export interface AttendancePromptDueEvent {
  meetupId: string;
  scheduledAt: Date;
  studentIds: string[];
}

// Scheduling: a pending proposal got no answer in time and was closed.
export interface MeetupExpiredEvent {
  expiredAt: Date;
  meetupId: string;
  proposerId: string;
  receiverId: string;
}

// Scheduling: a confirmed meetup still had no decided outcome a week after its
// time. It is closed as `not_attended`; `reportCount` is 0 or 1.
export interface MeetupClosedUnreportedEvent {
  closedAt: Date;
  meetupId: string;
  reportCount: number;
  studentAId: string;
  studentBId: string;
}

// Matching: a pending match request got no answer in time.
export interface MatchRequestExpiredEvent {
  expiredAt: Date;
  matchRequestId: string;
  receiverId: string;
  requesterId: string;
}

// #447/#446 — a Student soft-deleted their own account. Identity records it;
// Scheduling (cancel active proposals) and Conversation (close open
// conversations) each clean up their own data in a subscriber.
export interface AccountDeletedEvent {
  deletedAt: Date;
  userId: string;
}

// Recorded by Scheduling after a moderation or account-deletion cascade
// cancelled the Student's active proposals. `peerIds` are the other parties.
export interface ProposalsCancelledByCascadeEvent {
  peerIds: string[];
  targetId: string;
}

// #276 — Feature #275
export interface StudentProfileCompletedEvent {
  completedAt: Date;
  userId: string;
}

// #276 — Feature #275
export interface StudentProfileUpdatedEvent {
  updatedAt: Date;
  userId: string;
}

/** Event name → payload. */
export interface DomainEventMap {
  AccountDeleted: AccountDeletedEvent;
  AttendancePromptDue: AttendancePromptDueEvent;
  AttendanceReported: AttendanceReportedEvent;
  ConversationOpened: ConversationOpenedEvent;
  InterestProfileUpdated: InterestProfileUpdatedEvent;
  LanguageProfileUpdated: LanguageProfileUpdatedEvent;
  MatchRequestAccepted: MatchRequestAcceptedEvent;
  MatchRequestDeclined: MatchRequestDeclinedEvent;
  MatchRequestExpired: MatchRequestExpiredEvent;
  MatchRequestSent: MatchRequestSentEvent;
  MeetupCancelled: MeetupCancelledEvent;
  MeetupClosedUnreported: MeetupClosedUnreportedEvent;
  MeetupConfirmed: MeetupConfirmedEvent;
  MeetupCounterProposed: MeetupCounterProposedEvent;
  MeetupDeclined: MeetupDeclinedEvent;
  MeetupExpired: MeetupExpiredEvent;
  MeetupNotAttended: MeetupNotAttendedEvent;
  MeetupProposed: MeetupProposedEvent;
  MeetupReminderDue: MeetupReminderDueEvent;
  MeetupRescheduleDeclined: MeetupRescheduleDeclinedEvent;
  MeetupRescheduled: MeetupRescheduledEvent;
  MeetupRescheduleProposed: MeetupRescheduleProposedEvent;
  MeetupWithdrawn: MeetupWithdrawnEvent;
  MessageSent: MessageSentEvent;
  MessagingAccepted: MessagingAcceptedEvent;
  MessagingDeclined: MessagingDeclinedEvent;
  MessagingDeclineOutcome: MessagingDeclineOutcomeEvent;
  MessagingNudgeNeeded: MessagingNudgeNeededEvent;
  MessagingOptInPrompted: MessagingOptInPromptedEvent;
  ProfileCompleted: ProfileCompletedEvent;
  ProposalsCancelledByCascade: ProposalsCancelledByCascadeEvent;
  SipAndSpeakMomentCompleted: SipAndSpeakMomentCompletedEvent;
  StudentFlagged: StudentFlaggedEvent;
  StudentProfileCompleted: StudentProfileCompletedEvent;
  StudentProfileUpdated: StudentProfileUpdatedEvent;
  StudentRemoved: StudentRemovedEvent;
  StudentSuspended: StudentSuspendedEvent;
  StudentWarned: StudentWarnedEvent;
  SuspensionLifted: SuspensionLiftedEvent;
}

/** Every domain event name. */
export type DomainEventName = keyof DomainEventMap;

/** Handling context the outbox relay passes to every subscriber. */
export interface SubscriberContext {
  /**
   * Id of the outbox row being delivered. Stable across retries, so a
   * subscriber can use it as an idempotency key.
   */
  eventId: string;
}

/**
 * A durable reaction to one domain event. The outbox relay delivers each event
 * at-least-once to every subscriber of its name, awaiting `handle`; a throw
 * schedules a retry of THIS subscriber only. `handle` must therefore be
 * idempotent (or tolerate a repeat). `id` is stable (e.g.
 * "notifications.meetupConfirmed") — it is what the relay records as delivered,
 * so renaming it re-delivers pending events.
 */
export interface Subscriber<K extends DomainEventName = DomainEventName> {
  event: K;
  handle: (payload: DomainEventMap[K], ctx: SubscriberContext) => Promise<void>;
  id: string;
}

/**
 * A subscriber for any event: a distributive union, so each element keeps its
 * own `event` ↔ `payload` pairing inside a heterogeneous list.
 */
export type AnySubscriber = {
  [K in DomainEventName]: Subscriber<K>;
}[DomainEventName];

/** Every subscriber the relay dispatches to, in registration order. */
export type SubscriberMap = readonly AnySubscriber[];
