import { EventEmitter } from "node:events";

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
  time: string;
  venueName: string;
}

export interface MeetupConfirmedEvent {
  confirmedAt: Date;
  date: string;
  meetupId: string;
  proposerId: string;
  receiverId: string;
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

interface DomainEventMap {
  AttendanceReported: [AttendanceReportedEvent];
  ConversationOpened: [ConversationOpenedEvent];
  InterestProfileUpdated: [InterestProfileUpdatedEvent];
  LanguageProfileUpdated: [LanguageProfileUpdatedEvent];
  MatchRequestAccepted: [MatchRequestAcceptedEvent];
  MatchRequestDeclined: [MatchRequestDeclinedEvent];
  MatchRequestSent: [MatchRequestSentEvent];
  MeetupCancelled: [MeetupCancelledEvent];
  MeetupConfirmed: [MeetupConfirmedEvent];
  MeetupCounterProposed: [MeetupCounterProposedEvent];
  MeetupDeclined: [MeetupDeclinedEvent];
  MeetupNotAttended: [MeetupNotAttendedEvent];
  MeetupProposed: [MeetupProposedEvent];
  MeetupRescheduleDeclined: [MeetupRescheduleDeclinedEvent];
  MeetupRescheduled: [MeetupRescheduledEvent];
  MeetupRescheduleProposed: [MeetupRescheduleProposedEvent];
  MeetupWithdrawn: [MeetupWithdrawnEvent];
  MessageSent: [MessageSentEvent];
  MessagingAccepted: [MessagingAcceptedEvent];
  MessagingDeclined: [MessagingDeclinedEvent];
  MessagingDeclineOutcome: [MessagingDeclineOutcomeEvent];
  MessagingNudgeNeeded: [MessagingNudgeNeededEvent];
  MessagingOptInPrompted: [MessagingOptInPromptedEvent];
  ProfileCompleted: [ProfileCompletedEvent];
  ProposalsCancelledByCascade: [ProposalsCancelledByCascadeEvent];
  SipAndSpeakMomentCompleted: [SipAndSpeakMomentCompletedEvent];
  StudentFlagged: [StudentFlaggedEvent];
  StudentProfileCompleted: [StudentProfileCompletedEvent];
  StudentProfileUpdated: [StudentProfileUpdatedEvent];
  StudentRemoved: [StudentRemovedEvent];
  StudentSuspended: [StudentSuspendedEvent];
  StudentWarned: [StudentWarnedEvent];
  SuspensionLifted: [SuspensionLiftedEvent];
}

class TypedEventEmitter extends EventEmitter {
  emit<K extends keyof DomainEventMap>(
    event: K,
    ...args: DomainEventMap[K]
  ): boolean {
    return super.emit(event as string, ...args);
  }
  on<K extends keyof DomainEventMap>(
    event: K,
    listener: (...args: DomainEventMap[K]) => void
  ): this {
    return super.on(event as string, listener);
  }
  off<K extends keyof DomainEventMap>(
    event: K,
    listener: (...args: DomainEventMap[K]) => void
  ): this {
    return super.off(event as string, listener);
  }
  removeAllListeners(event?: keyof DomainEventMap): this {
    return super.removeAllListeners(event as string | undefined);
  }
}

export const domainEvents = new TypedEventEmitter();
