import { getLanguageFlag } from "@sip-and-speak/contracts";
import { Pressable, Text, View } from "react-native";
import { LEVEL_BLOCKS } from "@/features/profile/proficiency-levels";
import type { ProfileEditor } from "@/features/profile/use-profile-editor";
import { colors } from "@/shared/colors";
import { BORDER, GOLD, SectionLabel } from "./profile-ui";

export const LANGUAGE_SECTION_COPY = {
  spoken: {
    title: "Languages I speak",
    empty: "Add at least one spoken language to activate matching",
  },
  learning: {
    title: "Languages I'm learning",
    empty: "Add at least one language you are learning to activate matching",
  },
} as const;

/** The spoken or the learning languages, each with its CEFR level picker. */
export function LanguageSection({
  editor,
  type,
}: {
  editor: ProfileEditor;
  type: "spoken" | "learning";
}) {
  const {
    handleRemoveLanguage,
    learningLanguages,
    setAddingType,
    spokenLanguages,
    upsertLangMutation,
  } = editor;
  const items = type === "spoken" ? spokenLanguages : learningLanguages;
  const copy = LANGUAGE_SECTION_COPY[type];
  return (
    <View>
      <SectionLabel>{copy.title}</SectionLabel>
      {items.length === 0 && (
        <Text
          className="font-manrope mb-3 text-[13px]"
          style={{ color: colors.warningText }}
        >
          {copy.empty}
        </Text>
      )}
      <View className="gap-3">
        {items.map((lang) => (
          <View
            className="bg-brand-input gap-3 rounded-2xl p-4"
            key={lang.language}
            style={{ borderWidth: 1.5, borderColor: BORDER }}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2.5">
                <Text style={{ fontSize: 24 }}>
                  {getLanguageFlag(lang.language)}
                </Text>
                <Text className="font-manrope-bold text-foreground text-[15px]">
                  {lang.language}
                </Text>
              </View>
              <Pressable
                onPress={() => handleRemoveLanguage(lang.language, type)}
              >
                <Text
                  className="font-manrope text-[13px]"
                  style={{ color: colors.warningText }}
                >
                  Remove
                </Text>
              </Pressable>
            </View>
            <View className="flex-row gap-2">
              {LEVEL_BLOCKS.map((lvl) => (
                <Pressable
                  key={lvl.value}
                  onPress={() =>
                    upsertLangMutation.mutate({
                      language: lang.language,
                      type,
                      proficiency: lvl.value,
                    })
                  }
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 12,
                    alignItems: "center",
                    backgroundColor:
                      lang.proficiency === lvl.value
                        ? GOLD
                        : colors.transparent,
                    borderWidth: 1.5,
                    borderColor: lang.proficiency === lvl.value ? GOLD : BORDER,
                  }}
                >
                  <Text
                    className="font-manrope-bold text-[13px]"
                    style={{
                      color:
                        lang.proficiency === lvl.value
                          ? colors.brandForeground
                          : colors.mutedText,
                    }}
                  >
                    {lvl.label}
                  </Text>
                  <Text
                    className="font-manrope text-[11px]"
                    style={{
                      color:
                        lang.proficiency === lvl.value
                          ? colors.brandForeground
                          : BORDER,
                    }}
                  >
                    {lvl.sub}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <Pressable
          className="flex-row items-center gap-1 py-1"
          onPress={() => setAddingType(type)}
        >
          <Text
            className="font-manrope-semi text-[15px]"
            style={{ color: GOLD }}
          >
            + Add a language
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
