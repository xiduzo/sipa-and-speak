import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useProposeFlow } from "@/features/meetups/use-meetup-flow";
import { colors } from "@/shared/colors";
import { formatLongDayDate } from "@/shared/dates";
import { GoldButton } from "../../../shared/ui/gold-button";
import {
  DARK,
  ErrorBanner,
  GOLD,
  MUTED,
  MUTED_BORDER,
  suggestionSubtitle,
  VenuePicker,
} from "./meetup-flow-ui";

// ── propose content ───────────────────────────────────────────────────────────

export function ProposeContent({
  partnerId,
  partnerName,
  onDismiss,
}: {
  partnerId: string;
  partnerName: string;
  onDismiss: () => void;
}) {
  const f = useProposeFlow({ partnerId, partnerName, onDismiss });

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingTop: 8,
        paddingBottom: 32,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="mb-8">
        <Text
          className="font-manrope-semi mb-1 tracking-[2px] uppercase"
          style={{ fontSize: 11, color: GOLD }}
        >
          PLAN A SIP
        </Text>
        <Text
          className="font-caveat text-foreground leading-[46px]"
          style={{ fontSize: 42 }}
          testID="propose-header"
        >
          with {partnerName}
        </Text>
      </View>

      <Text
        className="font-manrope-semi mb-3 tracking-[2px] uppercase"
        style={{ fontSize: 11, color: MUTED }}
      >
        PICK A VENUE
      </Text>
      <VenuePicker
        loading={f.venuesLoading}
        onSelect={f.selectVenue}
        selectedId={f.selectedVenueId}
        venues={f.venues}
      />

      <Text
        className="font-manrope-semi mb-3 tracking-[2px] uppercase"
        style={{ fontSize: 11, color: MUTED }}
      >
        SUGGESTED TIMES
      </Text>
      <View className="mb-3 gap-3">
        {f.suggestions.map((s, idx) => {
          const selected = !f.customMode && f.selectedSuggestionIdx === idx;
          const subtitle = suggestionSubtitle(s);
          return (
            <TouchableOpacity
              activeOpacity={0.85}
              className="flex-row items-center rounded-2xl px-5 py-4"
              key={`${s.date}-${s.time}`}
              onPress={() => f.selectSuggestion(idx)}
              style={{
                backgroundColor: selected ? GOLD : colors.white,
                borderWidth: 1.5,
                borderColor: selected ? GOLD : MUTED_BORDER,
              }}
              testID="suggested-time-option"
            >
              <View className="flex-1 pr-3">
                <Text
                  className="font-manrope-bold text-foreground"
                  style={{ fontSize: 16 }}
                >
                  {s.weekday}, {s.time}
                </Text>
                <Text
                  className="font-manrope mt-0.5"
                  numberOfLines={1}
                  style={{ fontSize: 13, color: MUTED }}
                >
                  {subtitle}
                </Text>
              </View>
              <Text
                className="font-manrope-bold"
                style={{ fontSize: 18, color: MUTED }}
              >
                →
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Pressable
        className="mb-4 self-center py-2"
        onPress={f.toggleCustomMode}
        testID="propose-another-time"
      >
        <Text className="font-manrope" style={{ fontSize: 14, color: MUTED }}>
          {f.customMode ? "Use a suggested time" : "Or propose another time"}
        </Text>
      </Pressable>

      {f.customMode ? (
        <View className="mb-6 gap-3">
          <Pressable
            className="rounded-2xl px-5 py-4"
            onPress={() => f.setShowDatePicker(true)}
            style={{
              backgroundColor: colors.white,
              borderWidth: 1.5,
              borderColor: MUTED_BORDER,
            }}
            testID="date-input"
          >
            <Text
              className="font-manrope-semi mb-1 tracking-[2px] uppercase"
              style={{ fontSize: 11, color: MUTED }}
            >
              DATE
            </Text>
            <Text
              className="font-manrope-bold mt-0.5"
              style={{ fontSize: 16, color: f.customDate ? undefined : MUTED }}
            >
              {f.customDate ? formatLongDayDate(f.customDate) : "Select a date"}
            </Text>
          </Pressable>
          {f.showDatePicker ? (
            <DateTimePicker
              display={Platform.OS === "ios" ? "inline" : "default"}
              minimumDate={new Date()}
              mode="date"
              onChange={(_event, picked) => {
                f.setShowDatePicker(Platform.OS === "ios");
                if (picked) {
                  f.pickCustomDate(picked);
                }
              }}
              testID="date-picker"
              value={f.customDate ?? new Date()}
            />
          ) : null}

          <View
            className="rounded-2xl px-5 py-4"
            style={{
              backgroundColor: colors.white,
              borderWidth: 1.5,
              borderColor: MUTED_BORDER,
            }}
          >
            <Text
              className="font-manrope-semi mb-1 tracking-[2px] uppercase"
              style={{ fontSize: 11, color: MUTED }}
            >
              TIME
            </Text>
            {f.customSlotsLoaded ? (
              <View className="mt-1 flex flex-row flex-wrap gap-2">
                {f.customFreeSlots.map((slot) => (
                  <TouchableOpacity
                    className="rounded-xl px-4 py-2"
                    key={slot}
                    onPress={() => f.setCustomTime(slot)}
                    style={{
                      backgroundColor:
                        f.customTime === slot ? GOLD : colors.brandInput,
                      borderWidth: 1.5,
                      borderColor: f.customTime === slot ? GOLD : MUTED_BORDER,
                    }}
                    testID="time-slot"
                  >
                    <Text
                      className="font-manrope-semi"
                      style={{
                        fontSize: 14,
                        color: f.customTime === slot ? DARK : colors.bodyText,
                      }}
                    >
                      {slot}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <TextInput
                className="font-manrope-bold text-foreground"
                onChangeText={(t) => {
                  f.setCustomTime(t);
                  f.clearError();
                }}
                placeholder="14:00"
                placeholderTextColor={MUTED_BORDER}
                style={{ fontSize: 16 }}
                testID="time-input"
                value={f.customTime}
              />
            )}
          </View>
        </View>
      ) : null}

      <ErrorBanner error={f.error} testID="proposal-error" />
      <GoldButton
        disabled={f.submitting || f.venues.length === 0}
        label="Send proposal →"
        loading={f.submitting}
        onPress={f.submit}
      />
    </ScrollView>
  );
}
