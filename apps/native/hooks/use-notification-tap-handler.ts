import type { PushData } from "@sip-and-speak/contracts/push";
import { isPushType } from "@sip-and-speak/contracts/push";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import * as Notifications from "@/lib/notifications";
import { assertNever } from "@/utils/assert-never";

type NotificationData = Record<string, unknown> | undefined;

/**
 * Reads a received push payload as `PushData`. The payload is built by
 * notifications/builders.ts against the same type, so only `type` is checked.
 * Match-request pushes sent before `type: "match_request"` existed carry no
 * type; they are recognised by their ids.
 */
function asPushData(data: NotificationData): PushData | null {
  if (isPushType(data?.type)) {
    return data as PushData;
  }
  if (
    typeof data?.matchRequestId === "string" &&
    typeof data.requesterId === "string"
  ) {
    return {
      type: "match_request",
      matchRequestId: data.matchRequestId,
      requesterId: data.requesterId,
    };
  }
  return null;
}

/** The route a tapped notification should open, or null to stay put. */
function routeForNotification(data: NotificationData): string | null {
  const push = asPushData(data);
  if (!push) {
    return null;
  }

  switch (push.type) {
    // Payloads cross the network untyped: ids are re-checked before routing.
    case "match_request":
      return push.matchRequestId && push.requesterId
        ? `/partner/${push.requesterId}?matchRequestId=${push.matchRequestId}`
        : null;
    case "match_accepted":
      return push.matchedWithUserId
        ? `/propose-meetup?partnerId=${push.matchedWithUserId}`
        : null;
    case "match_declined":
    case "match_request_expired":
    case "meetup_proposed":
      return "/suggestions";
    case "meetup_declined":
    case "meetup_reminder":
    case "meetup_attendance_prompt":
    case "meetup_proposal_expired":
      return "/";
    case "message_received":
      return push.conversationId ? `/chat/${push.conversationId}` : null;
    case "meetup_confirmed":
    case "meetup_counter_proposed":
    case "meetup_cancelled":
    case "meetup_reschedule_proposed":
    case "meetup_rescheduled":
    case "meetup_reschedule_declined":
    case "sip_and_speak_moment_completed":
    case "meetup_not_attended":
    case "messaging_opt_in":
    case "messaging_nudge":
    case "conversation_opened":
    case "messaging_decline_outcome":
    case "student_warned":
    case "student_suspended":
    case "suspension_lifted":
    case "student_removed":
    case "proposal_cancelled":
      return null;
    default:
      return assertNever(push);
  }
}

export function useNotificationTapHandler() {
  const router = useRouter();

  // biome-ignore lint/correctness/useExhaustiveDependencies: mount-only on purpose — the tap listener and the cold-start check must run exactly once; re-running on a new `router` identity would re-handle the launch notification.
  useEffect(() => {
    function handleNotificationResponse(
      response: Notifications.NotificationResponse
    ) {
      const route = routeForNotification(
        response.notification.request.content.data as NotificationData
      );
      if (route) {
        router.push(route as never);
      }
    }

    // Background / foreground tap listener
    const subscription = Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse
    );

    // Cold-start: check if the app was opened by a notification tap
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleNotificationResponse(response);
      }
    });

    return () => subscription.remove();
  }, []);
}
