import DateTimePicker from "@react-native-community/datetimepicker";
import { Spinner } from "heroui-native";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MeetupConfirmedModal } from "@/components/meetup-confirmed-modal";
import type { SuggestionCard } from "@/hooks/use-meetup-flow";
import {
  useProposeFlow,
  useRescheduleFlow,
  useRespondFlow,
} from "@/hooks/use-meetup-flow";
import { colors, goldButtonBackground } from "@/lib/colors";
import {
  combineLocal,
  formatDayTime,
  formatLongDate,
  formatLongDayDate,
  formatTime,
  toDate,
} from "@/lib/dates";

const GOLD = "#F2C94C";
const MUTED_BORDER = "#D9C9BC";
const DARK = "#2C1810";
const MUTED = "#8A7570";

export type MeetupFlowMode =
  | { type: "propose"; partnerId: string; partnerName: string }
  | { type: "respond"; meetupId?: string }
  | {
      type: "reschedule";
      meetupId: string;
      currentVenueId: string;
      currentScheduledAt: Date | string;
    };

// ── presentational sub-components ──────────────────────────────────────────────
// Behaviour (queries, mutations, validation, cascades) lives in
// `@/hooks/use-meetup-flow`; pure date/slot logic in `@/utils/meetup-flow`.

/** Second line of a suggested-time card. */
function suggestionSubtitle(s: SuggestionCard): string {
  if (!s.isFree) {
    return "Tap or pick another time";
  }
  return s.hint ? `Both free · ${s.hint}` : "Both free";
}

function GoldButton({
  onPress,
  disabled,
  label,
  loading,
  testID,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
  loading?: boolean;
  testID?: string;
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
      testID={testID}
    >
      {loading ? <Spinner color="default" size="sm" /> : null}
      <Text
        className="font-manrope-bold text-[17px]"
        style={{ color: disabled || loading ? MUTED : DARK }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ErrorBanner({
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

function VenuePicker({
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

// ── respond content ───────────────────────────────────────────────────────────

export function RespondContent({
  meetupId: meetupIdProp,
  onDismiss,
}: {
  meetupId?: string;
  onDismiss: () => void;
}) {
  const f = useRespondFlow({ meetupId: meetupIdProp, onDismiss });

  if (f.confirmed) {
    return (
      <MeetupConfirmedModal
        onDismiss={f.dismissConfirmed}
        scheduledAt={f.confirmed.scheduledAt}
        venueName={f.confirmed.venueName}
        visible
      />
    );
  }

  if (f.isLoading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <Spinner />
      </View>
    );
  }

  if (!(f.hasProposal && f.proposal)) {
    return (
      <View
        className="flex-1 items-center justify-center p-6 py-20"
        testID="no-proposal-state"
      >
        <Text className="text-foreground font-manrope-bold mb-2 text-center text-lg">
          No incoming proposals
        </Text>
        <Text className="text-muted-foreground font-manrope text-center">
          There are no pending meetup proposals waiting for your response.
        </Text>
      </View>
    );
  }

  const { proposal } = f;

  if (f.counterMode) {
    return (
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 8,
          paddingBottom: 32,
        }}
      >
        <Text className="text-foreground font-manrope-bold mb-1 text-2xl">
          Counter-propose
        </Text>
        <Text
          className="text-muted-foreground font-manrope mb-6 text-sm"
          testID="counter-round-label"
        >
          Round {proposal.round + 1} of 5
        </Text>

        <Text
          className="font-manrope-semi mb-3 text-[11px] tracking-[2px] uppercase"
          style={{ color: MUTED }}
        >
          Location
        </Text>
        <VenuePicker
          loading={f.venuesLoading}
          onSelect={f.selectVenue}
          selectedId={f.selectedVenueId}
          venues={f.venues}
        />

        <Text
          className="font-manrope-semi mb-2 text-[11px] tracking-[2px] uppercase"
          style={{ color: MUTED }}
        >
          Date
        </Text>
        <TouchableOpacity
          className="mb-3 rounded-2xl px-5 py-4"
          onPress={() => f.setShowDatePicker(true)}
          style={{
            backgroundColor: colors.white,
            borderWidth: 1.5,
            borderColor: MUTED_BORDER,
          }}
          testID="counter-date-input"
        >
          <Text className="text-foreground font-manrope">
            {f.date ? formatLongDate(f.date) : "Select a date"}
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
                f.pickCounterDate(picked);
              }
            }}
            testID="counter-date-picker"
            value={toDate(f.date) ?? new Date()}
          />
        ) : null}

        <Text
          className="font-manrope-semi mt-4 mb-2 text-[11px] tracking-[2px] uppercase"
          style={{ color: MUTED }}
        >
          Time
        </Text>
        {f.counterSlotsLoaded ? (
          <View className="mb-6 flex flex-row flex-wrap gap-2">
            {f.counterFreeSlots.map((slot) => (
              <TouchableOpacity
                className="rounded-xl px-4 py-2"
                key={slot}
                onPress={() => f.setTime(slot)}
                style={{
                  backgroundColor: f.time === slot ? GOLD : colors.brandInput,
                  borderWidth: 1.5,
                  borderColor: f.time === slot ? GOLD : MUTED_BORDER,
                }}
                testID="time-slot"
              >
                <Text
                  className="font-manrope-semi"
                  style={{
                    fontSize: 14,
                    color: f.time === slot ? DARK : colors.bodyText,
                  }}
                >
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <Text className="text-muted-foreground font-manrope mb-6 text-sm">
            Select a date to see available time slots
          </Text>
        )}

        <ErrorBanner error={f.error} testID="counter-error" />
        <GoldButton
          disabled={f.isPending}
          label="Send counter-proposal →"
          loading={f.countering}
          onPress={f.submitCounter}
          testID="submit-counter-btn"
        />
        <Pressable className="items-center py-4" onPress={f.exitCounter}>
          <Text className="font-manrope" style={{ fontSize: 14, color: MUTED }}>
            Back
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  const { proposalScheduled } = f;

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingTop: 8,
        paddingBottom: 32,
      }}
    >
      <Text className="text-foreground font-manrope-bold mb-1 text-2xl">
        Meetup proposal
      </Text>
      <Text
        className="text-muted-foreground font-manrope mb-6 text-sm"
        testID="round-label"
      >
        Round {proposal.round} of 5
      </Text>

      <View
        className="mb-6 rounded-2xl p-4"
        style={{
          backgroundColor: colors.white,
          borderWidth: 1.5,
          borderColor: MUTED_BORDER,
        }}
      >
        <Text
          className="text-foreground font-manrope-semi mb-4 text-base"
          testID="proposer-name"
        >
          From {proposal.proposer.name}
        </Text>
        <View className="flex flex-col gap-2">
          <View className="flex-row items-center gap-2">
            <Text className="text-muted-foreground font-manrope w-20 text-sm">
              Location
            </Text>
            <Text
              className="text-foreground font-manrope-semi flex-1"
              testID="proposal-venue"
            >
              {proposal.venue.name}
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Text className="text-muted-foreground font-manrope w-20 text-sm">
              When
            </Text>
            <Text
              className="text-foreground font-manrope-semi flex-1"
              testID="proposal-datetime"
            >
              {formatDayTime(proposalScheduled)}
            </Text>
          </View>
        </View>
      </View>

      <ErrorBanner error={f.error} testID="response-error" />
      <View className="gap-3">
        <GoldButton
          disabled={f.isPending}
          label={f.accepting ? "Accepting…" : "Accept →"}
          loading={f.accepting}
          onPress={f.accept}
          testID="accept-btn"
        />
        {proposal.canCounterPropose ? (
          <Pressable
            className="items-center rounded-full"
            disabled={f.isPending}
            onPress={f.startCounter}
            style={{
              paddingVertical: 18,
              backgroundColor: colors.brandInput,
              borderWidth: 1.5,
              borderColor: MUTED_BORDER,
            }}
            testID="counter-propose-btn"
          >
            <Text
              className="font-manrope-bold"
              style={{ fontSize: 17, color: DARK }}
            >
              Counter-propose
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          className="items-center py-4"
          disabled={f.isPending}
          onPress={f.decline}
          testID="decline-btn"
        >
          <Text className="font-manrope" style={{ fontSize: 14, color: MUTED }}>
            {f.declining ? "Declining…" : "Decline"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// ── reschedule content ────────────────────────────────────────────────────────

function RescheduleContent({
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

// ── modal wrapper ─────────────────────────────────────────────────────────────

export function MeetupFlowModal({
  mode,
  onDismiss,
}: {
  mode: MeetupFlowMode | null;
  onDismiss: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      animationType="slide"
      onRequestClose={onDismiss}
      presentationStyle="pageSheet"
      visible={!!mode}
    >
      <View
        className="bg-background flex-1"
        style={{ paddingTop: 8, paddingBottom: insets.bottom }}
      >
        <View className="flex-row justify-end px-6 pb-4">
          <Pressable
            className="items-center justify-center rounded-full"
            onPress={onDismiss}
            style={{ width: 36, height: 36, backgroundColor: colors.chipBg }}
          >
            <Text
              className="font-manrope-bold"
              style={{ fontSize: 16, color: MUTED }}
            >
              ✕
            </Text>
          </Pressable>
        </View>

        {mode?.type === "propose" && (
          <ProposeContent
            onDismiss={onDismiss}
            partnerId={mode.partnerId}
            partnerName={mode.partnerName}
          />
        )}
        {mode?.type === "respond" && (
          <RespondContent meetupId={mode.meetupId} onDismiss={onDismiss} />
        )}
        {mode?.type === "reschedule" && (
          <RescheduleContent
            currentScheduledAt={mode.currentScheduledAt}
            currentVenueId={mode.currentVenueId}
            meetupId={mode.meetupId}
            onDismiss={onDismiss}
          />
        )}
      </View>
    </Modal>
  );
}
