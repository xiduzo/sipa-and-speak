import { Linking, Platform, Pressable, Text, View } from "react-native";
import type { ConfirmedMeetup } from "@/features/home/home-state";
import { meetupCardStatus } from "@/features/meetups";
import { colors } from "@/shared/colors";
import { formatDayFull, formatTime } from "@/shared/dates";
import { Avatar } from "@/shared/ui/avatar";
import { GOLD } from "@/shared/ui/tokens";

interface Props {
  meetup: ConfirmedMeetup;
  onAcceptReschedule?: () => void;
  onReschedule: () => void;
}

function openDirections(venueName: string) {
  const q = encodeURIComponent(venueName);
  const url = Platform.select({
    ios: `http://maps.apple.com/?q=${q}`,
    android: `geo:0,0?q=${q}`,
    default: `https://www.google.com/maps/search/?api=1&query=${q}`,
  });
  void Linking.openURL(url);
}

export function HeroConfirmed({
  meetup,
  onReschedule,
  onAcceptReschedule,
}: Props) {
  const dayName = formatDayFull(meetup.scheduledAt).toUpperCase();
  const timeLabel = formatTime(meetup.scheduledAt);

  const { rescheduleLabel, rescheduleDisabled, partnerProposedReschedule } =
    meetupCardStatus(meetup);

  return (
    <View>
      <Text
        className="font-manrope-semi text-brand-muted-foreground tracking-widest"
        style={{ fontSize: 12 }}
      >
        YOUR NEXT SIP
      </Text>

      <View
        className="mt-3 rounded-3xl p-5"
        style={{ backgroundColor: GOLD }}
        testID="hero-confirmed"
      >
        <View className="flex-row items-center gap-4">
          <Avatar
            fontSize={26}
            image={meetup.partner.image}
            name={meetup.partner.name}
            single
            size={64}
            tone="#E2C5BD"
          />
          <View className="flex-1">
            <Text
              className="text-brand-foreground font-jakarta"
              style={{ fontSize: 22 }}
            >
              {meetup.partner.name}
            </Text>
          </View>
        </View>

        <Text
          className="font-manrope-semi text-brand-foreground mt-6 tracking-widest"
          style={{ fontSize: 12 }}
        >
          {dayName}
        </Text>
        <View className="mt-1">
          <Text
            className="text-brand-foreground font-jakarta"
            style={{ fontSize: 56, lineHeight: 60 }}
            testID="hero-confirmed-time"
          >
            {timeLabel}
          </Text>
          <Text
            className="text-brand-foreground font-manrope-bold"
            style={{ fontSize: 14 }}
          >
            {meetup.venue.name}
          </Text>
        </View>

        <View className="mt-5 flex-row gap-3">
          <Pressable
            className="flex-1 items-center justify-center rounded-full"
            onPress={() => openDirections(meetup.venue.name)}
            style={{ height: 52, backgroundColor: colors.ink }}
            testID="directions-btn"
          >
            <Text
              className="font-manrope-bold"
              style={{ fontSize: 16, color: GOLD }}
            >
              Directions
            </Text>
          </Pressable>
          {partnerProposedReschedule && onAcceptReschedule ? (
            <Pressable
              className="flex-1 items-center justify-center rounded-full"
              onPress={onAcceptReschedule}
              style={{ height: 52, backgroundColor: colors.ink }}
              testID="accept-reschedule-btn"
            >
              <Text
                className="font-manrope-bold"
                style={{ fontSize: 14, color: GOLD }}
              >
                Accept
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            className="flex-1 items-center justify-center rounded-full"
            disabled={rescheduleDisabled}
            onPress={onReschedule}
            style={{
              height: 52,
              borderWidth: 1.5,
              borderColor: colors.ink,
              opacity: rescheduleDisabled ? 0.6 : 1,
            }}
            testID="reschedule-btn"
          >
            <Text className="font-manrope-bold" style={{ fontSize: 14 }}>
              {rescheduleLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
