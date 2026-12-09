import { useRouter } from "expo-router";
import { useEffect } from "react";
import * as Notifications from "@/lib/notifications";

type NotificationData = Record<string, unknown> | undefined;

function stringField(data: NotificationData, key: string): string | undefined {
  const value = data?.[key];
  return typeof value === "string" ? value : undefined;
}

/** The route a tapped notification should open, or null to stay put. */
function routeForNotification(data: NotificationData): string | null {
  const type = stringField(data, "type");

  switch (type) {
    case "match_accepted": {
      const matchedWithUserId = stringField(data, "matchedWithUserId");
      return matchedWithUserId
        ? `/propose-meetup?partnerId=${matchedWithUserId}`
        : null;
    }
    case "match_declined":
    case "meetup_proposed":
      return "/suggestions";
    case "meetup_declined":
      return "/";
    case "message_received": {
      const conversationId = stringField(data, "conversationId");
      return conversationId ? `/chat/${conversationId}` : null;
    }
    default: {
      const matchRequestId = stringField(data, "matchRequestId");
      const requesterId = stringField(data, "requesterId");
      if (!(matchRequestId && requesterId)) {
        return null;
      }
      return `/partner/${requesterId}?matchRequestId=${matchRequestId}`;
    }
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
