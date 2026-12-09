import type { PushType } from "@sip-and-speak/contracts/push";
import type { QueryClient } from "@tanstack/react-query";

import {
  invalidateChat,
  invalidateChatList,
  invalidateLockedChat,
} from "@/features/chat";
import { invalidateMatching } from "@/features/matching";
import { invalidateMeetups } from "@/features/meetups";
import { invalidateProfile } from "@/features/profile";
import { assertNever } from "@/shared/assert-never";

/**
 * A push that arrives while the app is open means server data changed. This
 * maps each push type to the feature caches it makes stale, so the open
 * screen refreshes without a pull-to-refresh.
 */
export function invalidateForPush(
  queryClient: QueryClient,
  type: PushType
): void {
  switch (type) {
    case "match_request":
    case "match_accepted":
    case "match_declined":
    case "match_request_expired":
      invalidateMatching(queryClient);
      return;
    case "meetup_proposed":
    case "meetup_counter_proposed":
    case "proposal_cancelled":
    case "meetup_proposal_expired":
      invalidateMeetups(queryClient);
      return;
    // Locked chats come from confirmed meetups: a meetup change moves them.
    case "meetup_confirmed":
    case "meetup_declined":
    case "meetup_cancelled":
    case "meetup_reschedule_proposed":
    case "meetup_rescheduled":
    case "meetup_reschedule_declined":
    case "sip_and_speak_moment_completed":
    case "meetup_not_attended":
    // Time-based jobs: the server changed the meetup with no user action.
    case "meetup_reminder":
    case "meetup_attendance_prompt":
      invalidateMeetups(queryClient);
      invalidateChatList(queryClient);
      return;
    case "messaging_opt_in":
    case "messaging_nudge":
    case "messaging_decline_outcome":
      invalidateLockedChat(queryClient);
      return;
    case "conversation_opened":
    case "message_received":
      invalidateChat(queryClient);
      return;
    // A moderation change can hide or show every list: refetch all.
    case "student_warned":
    case "student_suspended":
    case "suspension_lifted":
    case "student_removed":
      void invalidateProfile(queryClient);
      return;
    default:
      assertNever(type);
  }
}
