import { Pressable, Text, View } from "react-native";
import type { RouterOutputs } from "@/shared/trpc";
import { Avatar } from "@/shared/ui/avatar";
import { GOLD } from "@/shared/ui/tokens";

export const DARK = "#1A1A1A";

export const MUTED = "#8A7570";

export const DIVIDER = "#EFE7DD";

export const CREAM_BORDER = "#FAF6F1";

export type MatchEntry = RouterOutputs["matching"]["getMyMatches"][number];

export function MatchAvatar({
  name,
  image,
  isNew,
}: {
  name: string;
  image: string | null;
  isNew?: boolean;
}) {
  const size = 84;
  return (
    <View style={{ width: size, height: size }}>
      <Avatar
        color={DARK}
        fontSize={30}
        image={image}
        letterSpacing={-0.5}
        name={name}
        size={size}
      />
      {isNew ? (
        <View
          accessibilityLabel="new match"
          style={{
            position: "absolute",
            top: 2,
            right: 4,
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: GOLD,
            borderWidth: 2,
            borderColor: CREAM_BORDER,
          }}
        />
      ) : null}
    </View>
  );
}

export function MatchTile({
  match,
  isNew,
  onPress,
}: {
  match: MatchEntry;
  isNew?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={`Open ${match.partnerName}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        width: "33.3333%",
        alignItems: "center",
        paddingHorizontal: 4,
        paddingVertical: 8,
        opacity: pressed ? 0.7 : 1,
      })}
      testID="matched-partner-card"
    >
      <MatchAvatar
        image={match.partnerPhotoUrl}
        isNew={isNew}
        name={match.partnerName}
      />
      <Text
        className="font-jakarta"
        numberOfLines={1}
        style={{ fontSize: 15, color: DARK, marginTop: 10 }}
      >
        {match.partnerName}
      </Text>
    </Pressable>
  );
}

/** Dimmed while a request is in flight, otherwise the usual press feedback. */
export function pressOpacity(
  pending: boolean,
  pressed: boolean,
  pressedOpacity: number
): number {
  if (pending) {
    return 0.5;
  }
  return pressed ? pressedOpacity : 1;
}

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      className="font-manrope-semi"
      style={{
        fontSize: 11,
        color: MUTED,
        letterSpacing: 2,
        marginBottom: 14,
      }}
    >
      {children}
    </Text>
  );
}
