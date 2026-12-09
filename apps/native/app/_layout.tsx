import "@/lib/sentry";
import "@/global.css";
import { Caveat_700Bold } from "@expo-google-fonts/caveat";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from "@expo-google-fonts/manrope";
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import type { PushType } from "@sip-and-speak/contracts/push";
import { isPushType } from "@sip-and-speak/contracts/push";
import {
  focusManager,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { HeroUINativeProvider } from "heroui-native";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { MatchCelebrationModal } from "@/components/match-celebration-modal";
import { MeetupConfirmedModal } from "@/components/meetup-confirmed-modal";
import { OnboardingModal } from "@/components/onboarding-modal"; // edge-case: complete but no identity
import { AppThemeProvider } from "@/contexts/app-theme-context";
import { useNotificationTapHandler } from "@/hooks/use-notification-tap-handler";
import { usePushQueryInvalidation } from "@/hooks/use-push-query-invalidation";
import { authClient } from "@/lib/auth-client";
import { combineLocal } from "@/lib/dates";
import * as Notifications from "@/lib/notifications";
import { Sentry } from "@/lib/sentry";
import { queryClient, trpc } from "@/utils/trpc";

SplashScreen.preventAutoHideAsync();

/** Pushes shown as an in-app modal instead of a system alert. */
const CUSTOM_MODAL_TYPES: ReadonlySet<PushType> = new Set<PushType>([
  "match_accepted",
  "meetup_confirmed",
]);

function useNotificationCategories() {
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

function useDeviceTokenRegistration(isLoggedIn: boolean) {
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

interface MatchAlert {
  partnerId: string;
  partnerName: string;
}

function useForegroundMatchAlert(): [MatchAlert | null, () => void] {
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

interface MeetupAlert {
  date: string;
  time: string;
  venueName: string;
}

function useForegroundMeetupAlert(): [MeetupAlert | null, () => void] {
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

function devLog(...args: unknown[]) {
  if (__DEV__) {
    console.log(...args);
  }
}

function sessionLabel(
  session: unknown
): "signed-in" | "signed-out" | "loading" {
  if (session) {
    return "signed-in";
  }
  return session === null ? "signed-out" : "loading";
}

function AuthGuard() {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();
  const segments = useSegments();
  // biome-ignore lint/suspicious/noUnnecessaryConditions: the typings say non-null, but expo-router returns undefined until the root navigator mounts.
  const navigationReady = !!useRootNavigationState()?.key;

  useNotificationCategories();
  useDeviceTokenRegistration(!!session);
  useNotificationTapHandler();
  usePushQueryInvalidation();

  // Refetch stale queries on route change
  // biome-ignore lint/correctness/useExhaustiveDependencies: `segments` is the trigger — the effect exists to run on every route change.
  useEffect(() => {
    void queryClient.refetchQueries({ type: "active", stale: true });
  }, [segments]);

  useEffect(() => {
    devLog("[AuthGuard] state:", {
      navigationReady,
      isPending,
      session: sessionLabel(session),
      segments,
    });

    if (!navigationReady || isPending) {
      return;
    }

    const inEnrolment = segments[0] === "enrolment";
    const atRoot = (segments as string[]).length === 0;
    devLog("[AuthGuard] routing:", { inEnrolment, atRoot });

    if (!(session || inEnrolment)) {
      devLog("[AuthGuard] → /enrolment (not signed in)");
      router.replace("/enrolment");
    } else if (session && inEnrolment) {
      devLog("[AuthGuard] → /(tabs) (signed in)");
      queryClient.clear();
      router.replace("/(tabs)/home");
    } else {
      devLog("[AuthGuard] no redirect needed");
    }
  }, [navigationReady, isPending, session, segments, router]);

  return null;
}

function StackLayout() {
  return (
    <Stack screenOptions={{}}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="enrolment" options={{ headerShown: false }} />

      <Stack.Screen name="partner/[id]" options={{ headerShown: false }} />
      <Stack.Screen
        name="chat/[conversationId]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="chat/locked/[meetupId]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="propose-meetup"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="respond-meetup"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="match"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="profile"
        options={{ headerShown: false, presentation: "modal" }}
      />
    </Stack>
  );
}

function Layout() {
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (Platform.OS !== "web") {
        focusManager.setFocused(status === "active");
      }
    });
    return () => subscription.remove();
  }, []);

  const [fontsLoaded] = useFonts({
    Caveat_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    console.log("[Layout] fontsLoaded:", fontsLoaded);
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  const [matchAlert, dismissMatchAlert] = useForegroundMatchAlert();
  const [meetupAlert, dismissMeetupAlert] = useForegroundMeetupAlert();

  if (!fontsLoaded) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardProvider>
          <AppThemeProvider>
            <HeroUINativeProvider>
              <AuthGuard />
              <OnboardingModal />
              {matchAlert ? (
                <MatchCelebrationModal
                  onDismiss={dismissMatchAlert}
                  partnerId={matchAlert.partnerId}
                  partnerName={matchAlert.partnerName}
                  visible
                />
              ) : null}
              {meetupAlert
                ? (() => {
                    const scheduledAt = combineLocal(
                      meetupAlert.date,
                      meetupAlert.time
                    );
                    return scheduledAt ? (
                      <MeetupConfirmedModal
                        onDismiss={dismissMeetupAlert}
                        scheduledAt={scheduledAt}
                        venueName={meetupAlert.venueName}
                        visible
                      />
                    ) : null;
                  })()
                : null}
              <StackLayout />
            </HeroUINativeProvider>
          </AppThemeProvider>
        </KeyboardProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}

export default Sentry.wrap(Layout);
