import { getLanguageFlag, INTERESTS } from "@sip-and-speak/contracts";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import type { OnboardingLanguage } from "@/features/onboarding/onboarding-flow";
import type { OnboardingFlow } from "@/features/onboarding/use-onboarding-flow";
import { LEVEL_BLOCKS } from "@/features/profile";
import { colors } from "@/shared/colors";

export const GOLD = "#F2C94C";

export const MUTED_BORDER = "#D9C9BC";

/** The two proficiency-block colourways the surfaces ship with. */
export type LevelVariant = "gold" | "dark";

export const LEVEL_STYLES: Record<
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

export function LanguageCards({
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

/** Step 1 — first name and surname. */
export function NameStep({ flow }: { flow: OnboardingFlow }) {
  return (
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
  );
}

/** Step 2 — profile photo. */
export function PhotoStep({ flow }: { flow: OnboardingFlow }) {
  return (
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
            <Text style={{ fontSize: 40, color: MUTED_BORDER }}>+</Text>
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
  );
}

/** Step 5 — pick 3–7 interests. */
export function InterestsStep({ flow }: { flow: OnboardingFlow }) {
  return (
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
                borderColor: selected ? colors.brandForeground : MUTED_BORDER,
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
  );
}
