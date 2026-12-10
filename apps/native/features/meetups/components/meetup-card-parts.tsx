import { Pressable, Text, View } from "react-native";
import type { PillTone } from "@/features/meetups/meetup-card-status";
import { colors } from "@/shared/colors";
import { CARD, CARD_BLUE, GOLD } from "@/shared/ui/tokens";

export const DARK = "#1A1A1A";

export const MUTED = "#8A7570";

export const OUTLINE = "#1A1A1A";

export const TONE_BG: Record<PillTone, string> = {
  gold: GOLD,
  mint: CARD_BLUE,
  muted: CARD,
  rose: "#F1D9D2",
};

export function StatusPill({
  label,
  tone,
  testID,
}: {
  label: string;
  tone: PillTone;
  testID?: string;
}) {
  return (
    <View
      className="rounded-full"
      style={{
        backgroundColor: TONE_BG[tone],
        paddingHorizontal: 12,
        paddingVertical: 5,
      }}
      testID={testID}
    >
      <Text
        className="font-manrope-semi"
        style={{
          fontSize: 10,
          letterSpacing: 1.6,
          color: DARK,
        }}
      >
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

export function PrimaryPill({
  label,
  onPress,
  disabled,
  testID,
  flex,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  flex?: boolean;
}) {
  return (
    <Pressable
      className={`items-center justify-center rounded-full ${flex ? "flex-1" : ""}`}
      disabled={disabled}
      onPress={onPress}
      style={{
        height: 46,
        paddingHorizontal: 22,
        backgroundColor: GOLD,
        opacity: disabled ? 0.55 : 1,
      }}
      testID={testID}
    >
      <Text className="font-manrope-bold" style={{ fontSize: 14, color: DARK }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SecondaryPill({
  label,
  onPress,
  disabled,
  testID,
  flex,
  destructive,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  flex?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      className={`items-center justify-center rounded-full ${flex ? "flex-1" : ""}`}
      disabled={disabled}
      onPress={onPress}
      style={{
        height: 46,
        paddingHorizontal: 22,
        borderWidth: 1.5,
        borderColor: destructive ? colors.destructiveBorder : OUTLINE,
        opacity: disabled ? 0.55 : 1,
      }}
      testID={testID}
    >
      <Text
        className="font-manrope-bold"
        style={{
          fontSize: 14,
          color: destructive ? colors.destructiveText : DARK,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function CardShell({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  return (
    <View
      className="mb-3 rounded-3xl"
      style={{
        backgroundColor: colors.white,
        padding: 18,
      }}
      testID={testID}
    >
      {children}
    </View>
  );
}

export function CardHeader({
  partnerName,
  dateTimeLabel,
  venueName,
  rawDateTime,
  pill,
}: {
  partnerName: string;
  dateTimeLabel: string;
  venueName: string;
  rawDateTime: string;
  pill: React.ReactNode;
}) {
  return (
    <View className="mb-4">
      <View
        className="mb-1.5 flex-row items-start justify-between"
        style={{ gap: 12 }}
      >
        <Text
          className="font-jakarta flex-1"
          style={{ fontSize: 20, color: DARK }}
          testID="meetup-partner"
        >
          With {partnerName}
        </Text>
        {pill}
      </View>
      <View className="flex-row items-center" style={{ gap: 6 }}>
        <Text
          accessibilityLabel={rawDateTime}
          className="font-manrope-semi"
          style={{ fontSize: 13, color: DARK }}
          testID="meetup-datetime"
        >
          {dateTimeLabel}
        </Text>
        <Text className="font-manrope" style={{ fontSize: 13, color: MUTED }}>
          ·
        </Text>
        <Text
          className="font-manrope flex-1"
          numberOfLines={1}
          style={{ fontSize: 13, color: MUTED }}
          testID="meetup-venue"
        >
          {venueName}
        </Text>
      </View>
    </View>
  );
}
