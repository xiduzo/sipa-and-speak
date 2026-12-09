/**
 * Standalone onboarding screen — thin chrome over the shared wizard.
 *
 * Behaviour lives in `useOnboardingFlow` (@/hooks/use-onboarding-flow), the
 * JSX in `OnboardingWizardBody` (@/components/onboarding-wizard). This surface
 * only owns what is genuinely its own: routing (redirect home when onboarding
 * is already complete, navigate home on finish/skip), the always-visible
 * header Skip that saves a partial profile, and the gold proficiency-block
 * colourway.
 */
import { useRouter } from "expo-router";
import { Spinner } from "heroui-native";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OnboardingWizardBody } from "@/features/onboarding/components/onboarding-wizard";
import { useOnboardingFlow } from "@/features/onboarding/use-onboarding-flow";
import { authClient } from "@/shared/auth-client";

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();

  const flow = useOnboardingFlow({
    sessionUserId: session?.user?.id,
    onFinished: () => router.replace("/(tabs)/home"),
    onSkipped: () => router.replace("/(tabs)/home"),
  });

  useEffect(() => {
    if (flow.statusPending || flow.statusFetching) {
      return;
    }
    if (flow.statusComplete) {
      router.replace("/(tabs)/home");
    }
  }, [flow.statusComplete, flow.statusPending, flow.statusFetching, router]);

  if (flow.statusPending) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Spinner />
      </View>
    );
  }

  return (
    <View
      className="bg-background flex-1"
      style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <OnboardingWizardBody
        flow={flow}
        headerAccessory={
          <Pressable disabled={flow.isSaving} onPress={flow.skipWizard}>
            <Text className="font-manrope-semi text-foreground text-[15px]">
              Skip
            </Text>
          </Pressable>
        }
        learningAddLabel="+ Add another"
        levelVariant="gold"
      />
    </View>
  );
}
