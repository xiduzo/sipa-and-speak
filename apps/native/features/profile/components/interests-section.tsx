import { INTERESTS } from "@sip-and-speak/contracts";
import { Pressable, Text, View } from "react-native";
import type { ProfileEditor } from "@/features/profile/use-profile-editor";
import { colors } from "@/shared/colors";
import {
  BORDER,
  GOLD,
  MAX_INTERESTS,
  MIN_INTERESTS,
  SectionLabel,
} from "./profile-ui";

export function InterestsSection({ editor }: { editor: ProfileEditor }) {
  const { savedInterests, toggleInterestMutation } = editor;
  return (
    <View>
      <View className="mb-3 flex-row items-center justify-between">
        <SectionLabel>Interests</SectionLabel>
        <Text
          className="font-manrope text-[13px]"
          style={{ color: colors.mutedText }}
        >
          {savedInterests.length} / {MAX_INTERESTS}
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {INTERESTS.map((item) => {
          const selected = savedInterests.some(
            (i) => i.interest === item.value
          );
          const atMax = savedInterests.length >= MAX_INTERESTS && !selected;
          return (
            <Pressable
              disabled={toggleInterestMutation.isPending || atMax}
              key={item.value}
              onPress={() =>
                !atMax &&
                toggleInterestMutation.mutate({ interest: item.value })
              }
              style={{
                paddingHorizontal: 16,
                paddingVertical: 9,
                borderRadius: 50,
                backgroundColor: selected
                  ? colors.brandForeground
                  : colors.transparent,
                borderWidth: 1.5,
                borderColor: selected ? colors.brandForeground : BORDER,
                opacity: atMax ? 0.4 : 1,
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
      {savedInterests.length < MIN_INTERESTS && (
        <Text
          className="font-manrope mt-3 text-[13px]"
          style={{ color: colors.warningText }}
        >
          Pick at least {MIN_INTERESTS} to activate matching
        </Text>
      )}
    </View>
  );
}
