import { useEffect, useState } from "react";

import { invalidateForPush } from "@/push/foreground-invalidation";
import * as Notifications from "@/push/notifications";
import { asPushData } from "@/push/push-data";
import { queryClient } from "@/shared/trpc";

/** Refreshes the caches a push makes stale when it arrives in the foreground. */
export function useForegroundInvalidation() {
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const push = asPushData(notification.request.content.data);
        if (push) {
          invalidateForPush(queryClient, push.type);
        }
      }
    );
    return () => subscription.remove();
  }, []);
}

export interface MatchAlert {
  partnerId: string;
  partnerName: string;
}

export function useForegroundMatchAlert(): [MatchAlert | null, () => void] {
  const [alert, setAlert] = useState<MatchAlert | null>(null);

  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = notification.request.content.data as
          | Record<string, unknown>
          | undefined;
        if (data?.type !== "match_accepted") {
          return;
        }
        const partnerId =
          typeof data.matchedWithUserId === "string"
            ? data.matchedWithUserId
            : null;
        if (!partnerId) {
          return;
        }
        const partnerName =
          typeof data.partnerName === "string" && data.partnerName
            ? data.partnerName
            : "your match";
        setAlert({ partnerName, partnerId });
      }
    );
    return () => subscription.remove();
  }, []);

  return [alert, () => setAlert(null)];
}

export interface MeetupAlert {
  date: string;
  time: string;
  venueName: string;
}

export function useForegroundMeetupAlert(): [MeetupAlert | null, () => void] {
  const [alert, setAlert] = useState<MeetupAlert | null>(null);

  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = notification.request.content.data as
          | Record<string, unknown>
          | undefined;
        if (data?.type !== "meetup_confirmed") {
          return;
        }
        const venueName =
          typeof data.venueName === "string" ? data.venueName : null;
        const date = typeof data.date === "string" ? data.date : null;
        const time = typeof data.time === "string" ? data.time : null;
        if (!(venueName && date && time)) {
          return;
        }
        setAlert({ venueName, date, time });
      }
    );
    return () => subscription.remove();
  }, []);

  return [alert, () => setAlert(null)];
}
