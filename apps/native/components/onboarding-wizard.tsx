/**
 * Shared onboarding-wizard presentation — pure JSX over the
 * `useOnboardingFlow` view-model (`@/hooks/use-onboarding-flow`).
 *
 * Both wizard surfaces render this body; they differ only in chrome (screen vs
 * `Modal`), where the Skip affordance lives (`headerAccessory`), and two small
 * style choices (`levelVariant`, `learningAddLabel`). Everything behavioural
 * lives in the hook; everything vocabulary-like (titles, level blocks,
 * interests, flags) in utils.
 */

import { Spinner } from "heroui-native";
import type { ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { LanguagePickerModal } from "@/components/language-picker-modal";
import type { OnboardingFlow } from "@/hooks/use-onboarding-flow";
import { colors, goldButtonBackground } from "@/lib/colors";
import { INTERESTS } from "@/utils/interest-labels";
import { getLanguageFlag } from "@/utils/language-flags";
import type { OnboardingLanguage } from "@/utils/onboarding-flow";
import {
  LEVEL_BLOCKS,
  ONBOARDING_STEP_SUBTITLES,
  ONBOARDING_STEP_TITLES,
} from "@/utils/onboarding-flow";

const GOLD = "#F2C94C";
const MUTED_BORDER = "#D9C9BC";

export function GoldButton({
  onPress,
  disabled,
  label,
  loading,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
  loading?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: goldButtonBackground(disabled || loading, pressed),
        borderRadius: 50,
        paddingVertical: 18,
        alignItems: "center",
        opacity: disabled || loading ? 0.7 : 1,
        flexDirection: "row",
        justifyContent: "center",
        gap: 8,
      })}
    >
      {loading ? <Spinner color="default" size="sm" /> : null}
      <Text
        className="font-manrope-bold text-[17px]"
        style={{
          color:
            disabled || loading ? colors.mutedText : colors.brandForeground,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The two proficiency-block colourways the surfaces ship with. */
export type LevelVariant = "gold" | "dark";

const LEVEL_STYLES: Record<
  LevelVariant,
  {
    headerGap: string;
    paddingVertical: number;
    borderRadius: number;
    selectedBg: string;
    selectedText: string;
  }
> = {
  gold: {
    headerGap: "mb-3",
    paddingVertical: 10,
    borderRadius: 12,
    selectedBg: GOLD,
    selectedText: "#2C1810",
  },
  dark: {
    headerGap: "mb-4",
    paddingVertical: 8,
    borderRadius: 10,
    selectedBg: "#2C1810",
    selectedText: GOLD,
  },
};

function LanguageCards({
  languages,
  variant,
  addLabel,
  onAdd,
  onRemove,
  onSetProficiency,
}: {
  languages: OnboardingLanguage[];
  variant: LevelVariant;
  addLabel: string;
  onAdd: () => void;
  onRemove: (language: string) => void;
  onSetProficiency: (
    language: string,
    proficiency: OnboardingLanguage["proficiency"]
  ) => void;
}) {
  const s = LEVEL_STYLES[variant];
  return (
    <View className="gap-3">
      {languages.map((l) => (
        <View
          className="bg-brand-input rounded-2xl px-5 py-4"
          key={l.language}
          style={{ borderWidth: 2, borderColor: MUTED_BORDER }}
        >
          <View
            className={`flex-row items-center justify-between ${s.headerGap}`}
          >
            <View className="flex-row items-center gap-3">
              <Text style={{ fontSize: 24 }}>
                {getLanguageFlag(l.language, "🌐")}
              </Text>
              <Text className="font-manrope-bold text-foreground text-[16px]">
                {l.language}
              </Text>
            </View>
            <Pressable onPress={() => onRemove(l.language)}>
              <Text
                className="font-manrope text-[13px]"
                style={{ color: colors.warningText }}
              >
                Remove
              </Text>
            </Pressable>
          </View>
          <View className="flex-row gap-2">
            {LEVEL_BLOCKS.map((lvl) => {
              const selected = l.proficiency === lvl.value;
              return (
                <Pressable
                  key={lvl.value}
                  onPress={() => onSetProficiency(l.language, lvl.value)}
                  style={{
                    flex: 1,
                    paddingVertical: s.paddingVertical,
                    borderRadius: s.borderRadius,
                    alignItems: "center",
                    backgroundColor: selected
                      ? s.selectedBg
                      : colors.transparent,
                    borderWidth: 1.5,
                    borderColor: selected ? s.selectedBg : MUTED_BORDER,
                  }}
                >
                  <Text
                    className="font-manrope-bold text-[13px]"
                    style={{
                      color: selected ? s.selectedText : colors.mutedText,
                    }}
                  >
                    {lvl.label}
                  </Text>
                  <Text
                    className="font-manrope text-[11px]"
                    style={{ color: selected ? s.selectedText : MUTED_BORDER }}
                  >
                    {lvl.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      <Pressable className="flex-row items-center gap-2 py-2" onPress={onAdd}>
        <Text className="font-manrope-semi text-[15px]" style={{ color: GOLD }}>
          {addLabel}
        </Text>
      </Pressable>
    </View>
  );
}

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
            {step === 1 && (
              <View className="gap-4">
                <View className="gap-2">
                  <Text
                    className="font-manrope-semi text-[11px] tracking-[1.8px] uppercase"
                    style={{ color: colors.mutedText }}
                  >
                    First name
                  </Text>
                  <TextInput
                    autoCapitalize="words"
                    className="font-manrope-md text-foreground bg-brand-input rounded-2xl px-5 py-4 text-[17px]"
                    onChangeText={flow.setNameInput}
                    placeholder="Anna"
                    placeholderTextColor={MUTED_BORDER}
                    returnKeyType="next"
                    style={{ borderWidth: 2, borderColor: MUTED_BORDER }}
                    value={flow.nameInput}
                  />
                </View>
                <View className="gap-2">
                  <Text
                    className="font-manrope-semi text-[11px] tracking-[1.8px] uppercase"
                    style={{ color: colors.mutedText }}
                  >
                    Surname
                  </Text>
                  <TextInput
                    autoCapitalize="words"
                    className="font-manrope-md text-foreground bg-brand-input rounded-2xl px-5 py-4 text-[17px]"
                    onChangeText={flow.setSurnameInput}
                    onSubmitEditing={flow.continueFromName}
                    placeholder="de Vries"
                    placeholderTextColor={MUTED_BORDER}
                    returnKeyType="done"
                    style={{ borderWidth: 2, borderColor: MUTED_BORDER }}
                    value={flow.surnameInput}
                  />
                </View>
              </View>
            )}

            {/* Step 2 — Photo */}
            {step === 2 && (
              <View className="flex-1 items-center justify-center gap-4">
                <Pressable onPress={flow.pickPicture}>
                  {flow.imageUri ? (
                    <Image
                      source={{ uri: flow.imageUri }}
                      style={{
                        width: 180,
                        height: 180,
                        borderRadius: 90,
                        borderWidth: 3,
                        borderColor: GOLD,
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 180,
                        height: 180,
                        borderRadius: 90,
                        borderWidth: 3,
                        borderColor: GOLD,
                        backgroundColor: colors.inputAlt,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontSize: 40, color: MUTED_BORDER }}>
                        +
                      </Text>
                    </View>
                  )}
                </Pressable>
                <Text
                  className="font-manrope text-sm"
                  style={{ color: colors.mutedText }}
                >
                  Tap to upload or take a photo
                </Text>
              </View>
            )}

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
            {step === 5 && (
              <View>
                <View className="flex-row flex-wrap gap-2">
                  {INTERESTS.map((item) => {
                    const selected = flow.interests.includes(item.value);
                    return (
                      <Pressable
                        key={item.value}
                        onPress={() => flow.toggleInterest(item.value)}
                        style={{
                          paddingHorizontal: 16,
                          paddingVertical: 9,
                          borderRadius: 50,
                          backgroundColor: selected
                            ? colors.brandForeground
                            : colors.transparent,
                          borderWidth: 1.5,
                          borderColor: selected
                            ? colors.brandForeground
                            : MUTED_BORDER,
                        }}
                      >
                        <Text
                          className="font-manrope-semi text-[14px]"
                          style={{ color: selected ? GOLD : colors.bodyText }}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View className="mt-5 flex-row items-center justify-between">
                  <Text
                    className="font-manrope text-[14px]"
                    style={{ color: colors.mutedText }}
                  >
                    {flow.interests.length} picked
                  </Text>
                  {flow.canFinish ? (
                    <Text
                      className="font-manrope-semi text-[14px]"
                      style={{ color: GOLD }}
                    >
                      ready ✓
                    </Text>
                  ) : null}
                </View>
              </View>
            )}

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
                  <Pressable
                    className="items-center py-2.5"
                    onPress={flow.skipPhoto}
                  >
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
                  <Pressable
                    className="items-center py-2.5"
                    onPress={flow.goBack}
                  >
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
                  <Pressable
                    className="items-center py-2.5"
                    onPress={flow.goBack}
                  >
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
                  <Pressable
                    className="items-center py-2.5"
                    onPress={flow.goBack}
                  >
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
