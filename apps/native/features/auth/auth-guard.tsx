import { useRootNavigationState, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";

import { authClient } from "@/shared/auth-client";
import { queryClient } from "@/shared/trpc";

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

/** Sends a signed-out user to enrolment and a signed-in one into the app. */
export function AuthGuard() {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();
  const segments = useSegments();
  // biome-ignore lint/suspicious/noUnnecessaryConditions: the typings say non-null, but expo-router returns undefined until the root navigator mounts.
  const navigationReady = !!useRootNavigationState()?.key;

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
