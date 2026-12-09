/**
 * Push-notification vocabulary. The server (notifications/builders.ts) builds
 * each push's `data` payload as one `PushData` member; the native app reads it
 * back to route taps and show in-app alerts.
 */

export const PUSH_TYPES = [
  "match_request",
  "match_accepted",
  "match_declined",
  "meetup_proposed",
  "meetup_confirmed",
  "meetup_counter_proposed",
  "meetup_declined",
  "meetup_cancelled",
  "meetup_reschedule_proposed",
  "meetup_rescheduled",
  "meetup_reschedule_declined",
  "sip_and_speak_moment_completed",
  "meetup_not_attended",
  "messaging_opt_in",
  "messaging_nudge",
  "conversation_opened",
  "messaging_decline_outcome",
  "message_received",
  "student_warned",
  "student_suspended",
  "suspension_lifted",
  "student_removed",
  "proposal_cancelled",
  "meetup_reminder",
  "meetup_attendance_prompt",
  "meetup_proposal_expired",
  "match_request_expired",
] as const satisfies readonly PushData["type"][];

export type PushType = (typeof PUSH_TYPES)[number];

/** Pushes whose payload carries only the meetup they are about. */
type MeetupOnlyPushType =
  | "meetup_proposed"
  | "meetup_declined"
  | "meetup_cancelled"
  | "meetup_reschedule_proposed"
  | "meetup_rescheduled"
  | "meetup_reschedule_declined"
  | "sip_and_speak_moment_completed"
  | "meetup_not_attended"
  | "messaging_decline_outcome"
  | "meetup_reminder"
  | "meetup_attendance_prompt"
  | "meetup_proposal_expired";

/** Pushes whose payload carries no fields besides `type`. */
type BarePushType =
  | "suspension_lifted"
  | "student_removed"
  | "proposal_cancelled";

/** The `data` payload of a push, discriminated by `type`. */
export type PushData =
  | { type: "match_request"; matchRequestId: string; requesterId: string }
  | {
      type: "match_accepted";
      matchRequestId: string;
      matchedWithUserId: string;
      partnerName: string;
    }
  | {
      type: "match_declined" | "match_request_expired";
      matchRequestId: string;
    }
  | { type: MeetupOnlyPushType; meetupId: string }
  | {
      type: "meetup_confirmed";
      meetupId: string;
      venueName: string;
      date: string;
      time: string;
    }
  | { type: "meetup_counter_proposed"; meetupId: string; round: number }
  | {
      type: "messaging_opt_in" | "messaging_nudge";
      meetupId: string;
      deepLink: string;
    }
  | {
      type: "conversation_opened";
      conversationId: string;
      meetupId: string;
      deepLink: string;
    }
  | { type: "message_received"; conversationId: string; senderId: string }
  | { type: "student_warned"; flagId: string }
  | { type: "student_suspended"; flagId: string | null }
  | { type: BarePushType };

const PUSH_TYPE_SET: ReadonlySet<string> = new Set(PUSH_TYPES);

/** Narrows an untrusted value (e.g. `data.type` from a received push). */
export function isPushType(value: unknown): value is PushType {
  return typeof value === "string" && PUSH_TYPE_SET.has(value);
}
