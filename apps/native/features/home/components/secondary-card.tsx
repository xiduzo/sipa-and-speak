import { Pressable, Text } from "react-native";
import type { HomeState } from "@/features/home/home-state";
import { assertNever } from "@/shared/assert-never";
import { formatDayTime } from "@/shared/dates";
import { CARD } from "@/shared/ui/tokens";

interface Props {
  onPress: () => void;
  state: HomeState;
}

function describe(state: HomeState): {
  eyebrow: string;
  title: string;
  subtitle: string;
  emoji: string;
} {
  switch (state.kind) {
    case "post":
      return {
        eyebrow: "MEET-UP",
        title: "Did your meet-up take place?",
        subtitle: `Tell us about ${state.meetup.partner.name}`,
        emoji: "✓",
      };
    case "confirmed":
      return {
        eyebrow: "UPCOMING",
        title: state.meetup.partner.name,
        subtitle: formatDayTime(state.meetup.scheduledAt),
        emoji: "📍",
      };
    case "waiting":
      return state.proposal.isProposer
        ? {
            eyebrow: "WAITING",
            title: state.proposal.partner.name,
            subtitle: "Reply pending",
            emoji: "⏳",
          }
        : {
            eyebrow: "ACTION",
            title: state.proposal.partner.name,
            subtitle: "Needs your reply",
            emoji: "✉️",
          };
    case "matchfound":
      return {
        eyebrow: "NEW MATCH",
        title: state.match.partnerName,
        subtitle: "Propose a meetup",
        emoji: "☕",
      };
    case "nomeetup":
      return {
        eyebrow: "DISCOVER",
        title:
          state.matchCount > 0
            ? `${state.matchCount} matches waiting`
            : "Browse buddies",
        subtitle: "Find someone new",
        emoji: "🔎",
      };
    default:
      return assertNever(state);
  }
}

export function SecondaryCard({ state, onPress }: Props) {
  const { eyebrow, title, subtitle, emoji } = describe(state);
  return (
    <Pressable
      className="flex-1 rounded-2xl p-4"
      onPress={onPress}
      style={{ backgroundColor: CARD, minHeight: 110 }}
      testID={`secondary-${state.kind}`}
    >
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <Text
        className="font-manrope-semi text-brand-muted-foreground mt-2 tracking-widest"
        style={{ fontSize: 10 }}
      >
        {eyebrow}
      </Text>
      <Text
        className="text-brand-foreground font-manrope-bold mt-1"
        numberOfLines={1}
        style={{ fontSize: 14 }}
      >
        {title}
      </Text>
      <Text
        className="text-brand-muted-foreground font-manrope"
        numberOfLines={1}
        style={{ fontSize: 12 }}
      >
        {subtitle}
      </Text>
    </Pressable>
  );
}
