import "@/shared/sentry";
import "@/global.css";
import { focusManager } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

import { AuthGuard } from "@/features/auth";
import { OnboardingModal } from "@/features/onboarding"; // edge-case: complete but no identity
import { PushRuntime } from "@/push";
import { AppProviders } from "@/shared/app-providers";
import { Sentry } from "@/shared/sentry";
import { useAppFonts } from "@/shared/use-app-fonts";

SplashScreen.preventAutoHideAsync();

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

  const fontsLoaded = useAppFonts();

  useEffect(() => {
    console.log("[Layout] fontsLoaded:", fontsLoaded);
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AppProviders>
      <AuthGuard />
      <OnboardingModal />
      <PushRuntime />
      <StackLayout />
    </AppProviders>
  );
}

export default Sentry.wrap(Layout);
