import type { PushType } from "@sip-and-speak/contracts/push";
import { isPushType } from "@sip-and-speak/contracts/push";
import { useEffect } from "react";
import * as Notifications from "@/lib/notifications";
import { queryClient, trpc } from "@/utils/trpc";

/** The tRPC routers whose cached queries a push in the foreground makes stale. */
export type PushQueryScope = "matching" | "meetup";

/**
 * Pushes for changes the server made on its own (time-based jobs): no screen
 * mutation invalidated anything, so the push does. Other pushes follow a
 * user action whose screens refetch on focus and route change.
 */
export function queryScopesForPush(type: PushType): PushQueryScope[] {
  switch (type) {
    case "meetup_reminder":
    case "meetup_attendance_prompt":
    case "meetup_proposal_expired":
      return ["meetup"];
    case "match_request_expired":
      return ["matching"];
    default:
      return [];
  }
}

/** Invalidate the queries a foreground push makes stale. */
export function usePushQueryInvalidation(): void {
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const type = notification.request.content.data?.type;
        if (!isPushType(type)) {
          return;
        }
        for (const scope of queryScopesForPush(type)) {
          void queryClient.invalidateQueries({
            queryKey: trpc[scope].pathKey(),
          });
        }
      }
    );
    return () => subscription.remove();
  }, []);
}
