/**
 * Shared onboarding-wizard presentation — pure JSX over the
 * `useOnboardingFlow` view-model (`@/features/onboarding/use-onboarding-flow`).
 *
 * Both wizard surfaces render this body; they differ only in chrome (screen vs
 * `Modal`), where the Skip affordance lives (`headerAccessory`), and two small
 * style choices (`levelVariant`, `learningAddLabel`). Everything behavioural
 * lives in the hook; everything vocabulary-like (titles, level blocks,
 * interests, flags) in utils.
 */

import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  ONBOARDING_STEP_SUBTITLES,
  ONBOARDING_STEP_TITLES,
} from "@/features/onboarding/onboarding-flow";
import type { OnboardingFlow } from "@/features/onboarding/use-onboarding-flow";
import { colors } from "@/shared/colors";
import { LanguagePickerModal } from "@/shared/ui/language-picker-modal";
import { WizardCtas } from "./wizard-ctas";
import type { LevelVariant } from "./wizard-steps";
import {
  GOLD,
  InterestsStep,
  LanguageCards,
  MUTED_BORDER,
  NameStep,
  PhotoStep,
} from "./wizard-steps";

export function OnboardingWizardBody({
  flow,
  headerAccessory,
  levelVariant,
  learningAddLabel = "+ Add a language",
}: {
  flow: OnboardingFlow;
  /** Rendered right of the "ABOUT YOU · x OF y" label (each surface's Skip). */
  headerAccessory?: ReactNode;
  levelVariant: LevelVariant;
  learningAddLabel?: string;
}) {
  const { step, totalSteps } = flow;
  return (
    <>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 px-6 pt-6 pb-10" style={{ flex: 1 }}>
            {/* Header */}
            <View className="mb-3 flex-row items-center justify-between">
              <Text
                className="font-manrope-semi text-[11px] tracking-[2px] uppercase"
                style={{ color: GOLD }}
              >
                ABOUT YOU · {step} OF {totalSteps}
              </Text>
              {headerAccessory}
            </View>

            {/* Progress bar */}
            <View className="mb-8 flex-row gap-[4px]">
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
                <View
                  key={n}
                  style={{
                    flex: 1,
                    height: 3,
                    borderRadius: 2,
                    backgroundColor: n <= step ? GOLD : MUTED_BORDER,
                  }}
                />
              ))}
            </View>

            {/* Title + subtitle */}
            <View className="mb-8">
              <Text className="font-caveat text-foreground text-[42px] leading-[46px]">
                {ONBOARDING_STEP_TITLES[step - 1]}
              </Text>
              <Text
                className="font-manrope mt-3 text-[15px] leading-[22px] italic"
                style={{ color: colors.mutedText }}
              >
                {ONBOARDING_STEP_SUBTITLES[step - 1]}
              </Text>
            </View>

            {/* Step 1 — Name */}
            {step === 1 && <NameStep flow={flow} />}

            {/* Step 2 — Photo */}
            {step === 2 && <PhotoStep flow={flow} />}

            {/* Step 3 — Spoken languages */}
            {step === 3 && (
              <LanguageCards
                addLabel="+ Add a language"
                languages={flow.spokenLanguages}
                onAdd={() => flow.openPicker("spoken")}
                onRemove={flow.removeSpoken}
                onSetProficiency={flow.setSpokenProficiency}
                variant={levelVariant}
              />
            )}

            {/* Step 4 — Learning languages */}
            {step === 4 && (
              <LanguageCards
                addLabel={learningAddLabel}
                languages={flow.learningLanguages}
                onAdd={() => flow.openPicker("learning")}
                onRemove={flow.removeLearning}
                onSetProficiency={flow.setLearningProficiency}
                variant={levelVariant}
              />
            )}

            {/* Step 5 — Interests */}
            {step === 5 && <InterestsStep flow={flow} />}

            {flow.validationError ? (
              <View
                className="mt-4 rounded-xl p-3"
                style={{
                  backgroundColor: colors.warningBg,
                  borderWidth: 1,
                  borderColor: colors.warningText,
                }}
              >
                <Text
                  className="font-manrope text-[13px]"
                  style={{ color: colors.warningText }}
                >
                  {flow.validationError}
                </Text>
              </View>
            ) : null}

            <View className="flex-1" />

            {/* CTAs */}
            <WizardCtas flow={flow} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LanguagePickerModal
        disabledLanguages={
          flow.pickerTarget === "spoken"
            ? flow.spokenLanguages.map((l) => l.language)
            : flow.learningLanguages.map((l) => l.language)
        }
        onClose={flow.closePicker}
        onSelect={flow.addPickedLanguage}
        title={
          flow.pickerTarget === "spoken"
            ? "Add spoken language"
            : "Add learning language"
        }
        visible={flow.pickerTarget !== null}
      />
    </>
  );
}
