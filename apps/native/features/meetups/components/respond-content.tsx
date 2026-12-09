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
import { MeetupConfirmedModal } from "@/features/meetups/components/meetup-confirmed-modal";
import { useRespondFlow } from "@/features/meetups/use-respond-flow";
import { colors } from "@/shared/colors";
import { formatDayTime, formatLongDate, toDate } from "@/shared/dates";
import { GoldButton } from "../../../shared/ui/gold-button";
import {
  DARK,
  ErrorBanner,
  GOLD,
  MUTED,
  MUTED_BORDER,
  VenuePicker,
} from "./meetup-flow-ui";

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
