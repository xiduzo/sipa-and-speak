import { Pressable, Text, View } from "react-native";
import type { OnboardingFlow } from "@/features/onboarding/use-onboarding-flow";
import { colors } from "@/shared/colors";
import { GoldButton } from "@/shared/ui/gold-button";

/** The Continue / Back / Finish buttons of the current step. */
export function WizardCtas({ flow }: { flow: OnboardingFlow }) {
  const { step } = flow;
  return (
    <View className="mt-8 gap-3">
      {step === 1 && (
        <GoldButton
          label="Continue →"
          loading={flow.savingIdentity}
          onPress={flow.continueFromName}
        />
      )}
      {step === 2 && (
        <>
          <GoldButton
            label="Continue →"
            loading={flow.savingIdentity}
            onPress={flow.continueFromPhoto}
          />
          <Pressable className="items-center py-2.5" onPress={flow.skipPhoto}>
            <Text
              className="font-manrope text-sm"
              style={{ color: colors.mutedText }}
            >
              Or do this later
            </Text>
          </Pressable>
        </>
      )}
      {step === 3 && (
        <>
          <GoldButton
            disabled={!flow.canContinueSpoken}
            label="Continue →"
            onPress={flow.continueFromSpoken}
          />
          <Pressable className="items-center py-2.5" onPress={flow.goBack}>
            <Text
              className="font-manrope text-sm"
              style={{ color: colors.mutedText }}
            >
              ← Back
            </Text>
          </Pressable>
        </>
      )}
      {step === 4 && (
        <>
          <GoldButton
            disabled={!flow.canContinueLearning}
            label="Continue →"
            onPress={flow.continueFromLearning}
          />
          <Pressable className="items-center py-2.5" onPress={flow.goBack}>
            <Text
              className="font-manrope text-sm"
              style={{ color: colors.mutedText }}
            >
              ← Back
            </Text>
          </Pressable>
        </>
      )}
      {step === 5 && (
        <>
          <GoldButton
            disabled={!flow.canFinish}
            label="Finish — find matches →"
            loading={flow.finishing}
            onPress={flow.finish}
          />
          <Pressable className="items-center py-2.5" onPress={flow.goBack}>
            <Text
              className="font-manrope text-sm"
              style={{ color: colors.mutedText }}
            >
              ← Back
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}
