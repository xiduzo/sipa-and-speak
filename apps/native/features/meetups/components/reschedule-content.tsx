import DateTimePicker from "@react-native-community/datetimepicker";
import { Spinner } from "heroui-native";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRescheduleFlow } from "@/features/meetups/use-reschedule-flow";
import { colors } from "@/shared/colors";
import {
  combineLocal,
  formatLongDayDate,
  formatTime,
  toDate,
} from "@/shared/dates";
import { GoldButton } from "../../../shared/ui/gold-button";
import { DARK, ErrorBanner, GOLD, MUTED, MUTED_BORDER } from "./meetup-flow-ui";

// ── reschedule content ────────────────────────────────────────────────────────

export function RescheduleContent({
  meetupId,
  currentVenueId,
  currentScheduledAt,
  onDismiss,
}: {
  meetupId: string;
  currentVenueId: string;
  currentScheduledAt: Date | string;
  onDismiss: () => void;
}) {
  const f = useRescheduleFlow({
    meetupId,
    currentVenueId,
    currentScheduledAt,
    onDismiss,
  });

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingTop: 8,
        paddingBottom: 32,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="mb-6">
        <Text
          className="font-manrope-semi mb-1 tracking-[2px] uppercase"
          style={{ fontSize: 11, color: GOLD }}
        >
          CHANGE PLANS
        </Text>
        <Text className="font-caveat text-foreground" style={{ fontSize: 36 }}>
          Reschedule meetup
        </Text>
      </View>

      <Text
        className="font-manrope-semi mb-3 tracking-[2px] uppercase"
        style={{ fontSize: 11, color: MUTED }}
      >
        PICK A VENUE
      </Text>
      {f.venuesLoading ? (
        <View className="items-center py-6">
          <Spinner />
        </View>
      ) : (
        <View className="mb-6 gap-3">
          {f.venues.map((v) => (
            <TouchableOpacity
              activeOpacity={0.85}
              className="flex-row items-center rounded-2xl px-5 py-4"
              key={v.id}
              onPress={() => f.selectVenue(v.id)}
              style={{
                backgroundColor: colors.white,
                borderWidth: f.venueId === v.id ? 2 : 1.5,
                borderColor: f.venueId === v.id ? GOLD : MUTED_BORDER,
              }}
              testID="reschedule-venue-option"
            >
              <View className="flex-1 pr-3">
                <Text
                  className="font-manrope-bold text-foreground"
                  style={{ fontSize: 16 }}
                >
                  {v.name}
                </Text>
              </View>
              {f.venueId === v.id ? (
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
          ))}
        </View>
      )}

      <Text
        className="font-manrope-semi mb-2 tracking-[2px] uppercase"
        style={{ fontSize: 11, color: MUTED }}
      >
        DATE
      </Text>
      <TouchableOpacity
        className="mb-4 rounded-2xl px-5 py-4"
        onPress={() => f.setShowDatePicker(true)}
        style={{
          backgroundColor: colors.white,
          borderWidth: 1.5,
          borderColor: MUTED_BORDER,
        }}
        testID="reschedule-date-input"
      >
        <Text className="font-manrope text-foreground">
          {f.date ? formatLongDayDate(f.date) : "Select a date"}
        </Text>
      </TouchableOpacity>
      {f.showDatePicker ? (
        <DateTimePicker
          display={Platform.OS === "ios" ? "inline" : "default"}
          minimumDate={new Date()}
          mode="date"
          onChange={(_event, picked) => {
            f.setShowDatePicker(Platform.OS === "ios");
            if (picked) {
              f.pickDate(picked);
            }
          }}
          testID="reschedule-date-picker"
          value={toDate(f.date) ?? new Date()}
        />
      ) : null}

      <Text
        className="font-manrope-semi mt-2 mb-2 tracking-[2px] uppercase"
        style={{ fontSize: 11, color: MUTED }}
      >
        TIME
      </Text>
      <TouchableOpacity
        className="mb-6 rounded-2xl px-5 py-4"
        onPress={() => f.setShowTimePicker(true)}
        style={{
          backgroundColor: colors.white,
          borderWidth: 1.5,
          borderColor: MUTED_BORDER,
        }}
        testID="reschedule-time-input"
      >
        <Text className="font-manrope text-foreground">
          {f.time
            ? formatTime(combineLocal(f.date || "2000-01-01", f.time))
            : "Select a time"}
        </Text>
      </TouchableOpacity>
      {f.showTimePicker ? (
        <DateTimePicker
          display={Platform.OS === "ios" ? "inline" : "default"}
          mode="time"
          onChange={(_event, picked) => {
            f.setShowTimePicker(Platform.OS === "ios");
            if (picked) {
              f.pickTime(picked);
            }
          }}
          testID="reschedule-time-picker"
          value={
            (f.time ? combineLocal(f.date || "2000-01-01", f.time) : null) ??
            new Date()
          }
        />
      ) : null}

      <ErrorBanner error={f.error} testID="reschedule-error" />
      <GoldButton
        disabled={f.submitting}
        label="Propose reschedule →"
        loading={f.submitting}
        onPress={f.submit}
        testID="reschedule-submit-btn"
      />
      <Pressable className="items-center py-4" onPress={onDismiss}>
        <Text className="font-manrope" style={{ fontSize: 14, color: MUTED }}>
          Cancel
        </Text>
      </Pressable>
    </ScrollView>
  );
}
