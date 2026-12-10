import type { PushType } from "@sip-and-speak/contracts/push";
import { isPushType } from "@sip-and-speak/contracts/push";
import { useMutation } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useEffect } from "react";
import { Platform } from "react-native";

import * as Notifications from "@/push/notifications";
import { trpc } from "@/shared/trpc";

/** Pushes shown as an in-app modal instead of a system alert. */
const CUSTOM_MODAL_TYPES: ReadonlySet<PushType> = new Set<PushType>([
  "match_accepted",
  "meetup_confirmed",
]);

export function useNotificationCategories() {
  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: (notification) => {
        const type = notification.request.content.data?.type;
        const hasCustomModal = isPushType(type) && CUSTOM_MODAL_TYPES.has(type);
        return Promise.resolve({
          shouldShowAlert: !hasCustomModal,
          shouldPlaySound: !hasCustomModal,
          shouldSetBadge: true,
        });
      },
    });
    void Notifications.setNotificationCategoryAsync("match_accepted", [
      { identifier: "connect_now", buttonTitle: "Connect Now" },
    ]);
  }, []);
}

function devicePlatform(): "ios" | "android" | "web" {
  if (Platform.OS === "ios" || Platform.OS === "android") {
    return Platform.OS;
  }
  return "web";
}

export function useDeviceTokenRegistration(isLoggedIn: boolean) {
  // `mutate` is referentially stable across renders (TanStack Query).
  const { mutate: registerToken } = useMutation(
    trpc.profile.registerDeviceToken.mutationOptions()
  );

  useEffect(() => {
    if (!isLoggedIn) {
      return;
    }

    async function register() {
      try {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== "granted") {
          return;
        }

        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          Constants.easConfig?.projectId;
        const tokenData = await Notifications.getExpoPushTokenAsync({
          projectId,
        });
        registerToken({ token: tokenData.data, platform: devicePlatform() });
      } catch {
        // Push token unavailable (simulator or missing EAS projectId) — non-fatal
      }
    }

    void register();
  }, [isLoggedIn, registerToken]);
}
