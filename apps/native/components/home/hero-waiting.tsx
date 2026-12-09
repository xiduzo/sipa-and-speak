import { Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { formatDayTime, formatRelativeTime } from "./format";
import type { PendingProposal } from "./home-state";
import { CARD, GOLD } from "./tokens";

interface Props {
  onRespond: () => void;
  proposal: PendingProposal;
}

export function HeroWaiting({ proposal, onRespond }: Props) {
  const dayTime = formatDayTime(proposal.scheduledAt);
  const relative = formatRelativeTime(proposal.createdAt);

  if (proposal.isProposer) {
    return (
      <View>
        <Text
          className="font-manrope-semi text-brand-muted-foreground tracking-widest"
          style={{ fontSize: 12 }}
        >
          WAITING FOR REPLY
        </Text>

        <View
          className="mt-3 rounded-3xl p-5"
          style={{ backgroundColor: "#FFFFFF" }}
          testID="hero-waiting-outgoing"
        >
          <View className="flex-row items-center gap-4">
            <Avatar
              fontSize={26}
              image={proposal.partner.image}
              name={proposal.partner.name}
              single
              size={64}
              tone="#E2C5BD"
            />
            <View className="flex-1">
              <Text
                className="text-brand-foreground font-jakarta"
                style={{ fontSize: 22 }}
              >
                {proposal.partner.name}
              </Text>
              <Text
                className="text-brand-muted-foreground font-manrope mt-0.5"
                style={{ fontSize: 13 }}
              >
                Sent {relative.toLowerCase()}
              </Text>
            </View>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: GOLD,
              }}
              testID="pulse-dot"
            />
          </View>

          <View
            className="mt-4 rounded-2xl p-4"
            style={{ backgroundColor: CARD }}
          >
            <Text
              className="text-brand-muted-foreground font-manrope"
              style={{ fontSize: 12 }}
            >
              You proposed
            </Text>
            <Text
              className="text-brand-foreground font-manrope-bold mt-1"
              style={{ fontSize: 16 }}
            >
              {dayTime} · {proposal.venue.name}
            </Text>
          </View>

          <Text
            className="text-brand-muted-foreground font-manrope mt-4 italic"
            style={{ fontSize: 13 }}
          >
            Most replies come within a day. We&apos;ll nudge them for you.
          </Text>
        </View>
      </View>
    );
  }

  // Incoming — needs your response
  return (
    <View>
      <Text
        className="font-manrope-semi text-brand-muted-foreground tracking-widest"
        style={{ fontSize: 12 }}
      >
        NEEDS YOUR REPLY
      </Text>

      <View
        className="mt-3 rounded-3xl p-5"
        style={{ backgroundColor: "#FFFFFF" }}
        testID="hero-waiting-incoming"
      >
        <View className="flex-row items-center gap-4">
          <Avatar
            fontSize={26}
            image={proposal.partner.image}
            name={proposal.partner.name}
            single
            size={64}
            tone="#E2C5BD"
          />
          <View className="flex-1">
            <Text
              className="text-brand-foreground font-jakarta"
              style={{ fontSize: 22 }}
            >
              {proposal.partner.name}
            </Text>
            <Text
              className="text-brand-muted-foreground font-manrope mt-0.5"
              style={{ fontSize: 13 }}
            >
              proposed {relative.toLowerCase()}
            </Text>
          </View>
        </View>

        <View
          className="mt-4 rounded-2xl p-4"
          style={{ backgroundColor: CARD }}
        >
          <Text
            className="text-brand-foreground font-manrope-bold"
            style={{ fontSize: 16 }}
          >
            {dayTime} · {proposal.venue.name}
          </Text>
        </View>

        <Pressable
          className="mt-5 items-center justify-center rounded-full"
          onPress={onRespond}
          style={{ height: 52, backgroundColor: GOLD }}
          testID="respond-cta"
        >
          <Text className="font-manrope-bold" style={{ fontSize: 16 }}>
            Respond →
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
