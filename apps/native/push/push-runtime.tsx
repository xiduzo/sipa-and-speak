import { MatchCelebrationModal } from "@/features/matching";
import { MeetupConfirmedModal } from "@/features/meetups";
import {
  useForegroundInvalidation,
  useForegroundMatchAlert,
  useForegroundMeetupAlert,
} from "@/push/use-foreground-push";
import { useNotificationTapHandler } from "@/push/use-notification-tap-handler";
import {
  useDeviceTokenRegistration,
  useNotificationCategories,
} from "@/push/use-push-registration";
import { authClient } from "@/shared/auth-client";
import { combineLocal } from "@/shared/dates";

/**
 * Everything push does while the app runs: registers the device token,
 * routes taps, refreshes caches for foreground pushes, and shows the in-app
 * modals for a new match and a confirmed meetup.
 */
export function PushRuntime() {
  const { data: session } = authClient.useSession();

  useNotificationCategories();
  useDeviceTokenRegistration(!!session);
  useNotificationTapHandler();
  useForegroundInvalidation();

  const [matchAlert, dismissMatchAlert] = useForegroundMatchAlert();
  const [meetupAlert, dismissMeetupAlert] = useForegroundMeetupAlert();
  const meetupScheduledAt = meetupAlert
    ? combineLocal(meetupAlert.date, meetupAlert.time)
    : null;

  return (
    <>
      {matchAlert ? (
        <MatchCelebrationModal
          onDismiss={dismissMatchAlert}
          partnerId={matchAlert.partnerId}
          partnerName={matchAlert.partnerName}
          visible
        />
      ) : null}
      {meetupAlert && meetupScheduledAt ? (
        <MeetupConfirmedModal
          onDismiss={dismissMeetupAlert}
          scheduledAt={meetupScheduledAt}
          venueName={meetupAlert.venueName}
          visible
        />
      ) : null}
    </>
  );
}
