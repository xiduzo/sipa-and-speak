import Constants from "expo-constants";
import { Platform } from "react-native";

interface Subscription {
  remove: () => void;
}

export interface NotificationResponse {
  notification: {
    request: {
      content: { data?: Record<string, unknown> | null; body?: string | null };
    };
  };
}

interface NotificationReceived {
  request: {
    content: { data?: Record<string, unknown> | null; body?: string | null };
  };
}

interface NotificationHandlerResponse {
  shouldPlaySound: boolean;
  shouldSetBadge: boolean;
  shouldShowAlert: boolean;
}

interface NotificationsApi {
  addNotificationReceivedListener: (
    cb: (n: NotificationReceived) => void
  ) => Subscription;
  addNotificationResponseReceivedListener: (
    cb: (r: NotificationResponse) => void
  ) => Subscription;
  getExpoPushTokenAsync: (opts?: {
    projectId?: string;
  }) => Promise<{ data: string }>;
  getLastNotificationResponseAsync: () => Promise<NotificationResponse | null>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
  setNotificationCategoryAsync: (
    id: string,
    actions: Array<{ identifier: string; buttonTitle: string }>
  ) => Promise<unknown>;
  setNotificationHandler: (
    handler: {
      handleNotification: (
        n: NotificationReceived
      ) => Promise<NotificationHandlerResponse>;
    } | null
  ) => void;
}

const isExpoGoAndroid =
  Platform.OS === "android" && Constants.appOwnership === "expo";

const noopSubscription: Subscription = { remove: () => undefined };

const stub: NotificationsApi = {
  setNotificationCategoryAsync: async () => undefined,
  setNotificationHandler: () => undefined,
  requestPermissionsAsync: async () => ({ status: "denied" }),
  getExpoPushTokenAsync: () =>
    Promise.reject(
      new Error("Push notifications unavailable in Expo Go on Android")
    ),
  addNotificationReceivedListener: () => noopSubscription,
  addNotificationResponseReceivedListener: () => noopSubscription,
  getLastNotificationResponseAsync: async () => null,
};

const impl: NotificationsApi = isExpoGoAndroid
  ? stub
  : (require("expo-notifications") as NotificationsApi);

export const {
  setNotificationCategoryAsync,
  setNotificationHandler,
  requestPermissionsAsync,
  getExpoPushTokenAsync,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
} = impl;
