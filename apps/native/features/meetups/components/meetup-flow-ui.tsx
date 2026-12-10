import { Spinner } from "heroui-native";
import { Text, TouchableOpacity, View } from "react-native";
import type { SuggestionCard } from "@/features/meetups/meetup-flow";
import { colors } from "@/shared/colors";

export const GOLD = "#F2C94C";

export const MUTED_BORDER = "#D9C9BC";

export const DARK = "#2C1810";

export const MUTED = "#8A7570";

// ── presentational sub-components ──────────────────────────────────────────────
// Behaviour (queries, mutations, validation, cascades) lives in
// `@/features/meetups/use-meetup-flow`; pure date/slot logic in `@/features/meetups/meetup-flow`.

/** Second line of a suggested-time card. */
export function suggestionSubtitle(s: SuggestionCard): string {
  if (!s.isFree) {
    return "Tap or pick another time";
  }
  return s.hint ? `Both free · ${s.hint}` : "Both free";
}

export function ErrorBanner({
  error,
  testID,
}: {
  error: string | null;
  testID?: string;
}) {
  if (!error) {
    return null;
  }
  return (
    <View
      className="mb-4 rounded-xl px-4 py-3"
      style={{
        backgroundColor: colors.warningBg,
        borderWidth: 1,
        borderColor: colors.warningText,
      }}
    >
      <Text
        className="font-manrope text-[13px]"
        style={{ color: colors.warningText }}
        testID={testID}
      >
        {error}
      </Text>
    </View>
  );
}

export function VenuePicker({
  venues,
  loading,
  selectedId,
  onSelect,
}: {
  venues: { id: string; name: string; description?: string | null }[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (loading) {
    return (
      <View className="items-center py-6">
        <Spinner />
      </View>
    );
  }
  if (venues.length === 0) {
    return (
      <View
        className="mb-6 rounded-2xl px-5 py-4"
        style={{
          backgroundColor: colors.brandInput,
          borderWidth: 1.5,
          borderColor: MUTED_BORDER,
        }}
      >
        <Text className="font-manrope text-[14px]" style={{ color: MUTED }}>
          No venues available at the moment. Check back soon.
        </Text>
      </View>
    );
  }
  return (
    <View className="mb-6 gap-3">
      {venues.map((v) => {
        const picked = selectedId === v.id;
        return (
          <TouchableOpacity
            activeOpacity={0.85}
            className="flex-row items-center rounded-2xl px-5 py-4"
            key={v.id}
            onPress={() => onSelect(v.id)}
            style={{
              backgroundColor: colors.white,
              borderWidth: picked ? 2 : 1.5,
              borderColor: picked ? GOLD : MUTED_BORDER,
            }}
            testID="venue-option"
          >
            <View className="flex-1 pr-3">
              <Text
                className="font-manrope-bold text-foreground"
                style={{ fontSize: 16 }}
              >
                {v.name}
              </Text>
              {v.description ? (
                <Text
                  className="font-manrope mt-0.5"
                  numberOfLines={1}
                  style={{ fontSize: 13, color: MUTED }}
                >
                  {v.description}
                </Text>
              ) : null}
            </View>
            {picked ? (
              <View
                className="rounded-full px-3 py-1"
                style={{ backgroundColor: GOLD }}
              >
                <Text
                  className="font-manrope-semi text-[12px]"
                  style={{ color: DARK }}
                >
                  picked
                </Text>
              </View>
            ) : (
              <Text
                className="font-manrope-bold"
                style={{ fontSize: 18, color: MUTED }}
              >
                →
              </Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
