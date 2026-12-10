import { getLanguageCode } from "@sip-and-speak/contracts";
import { Pressable, Text, View } from "react-native";
import type { DiscoverPartner } from "@/features/home/home-state";
import { CARD, GOLD } from "@/shared/ui/tokens";

function uniqueLanguageCodes(partners: DiscoverPartner[]): string[] {
  const set = new Set<string>();
  for (const p of partners) {
    const native = p.spokenLanguages.find((l) => l.proficiency === "native");
    const lang = native?.language ?? p.spokenLanguages[0]?.language;
    if (lang) {
      set.add(getLanguageCode(lang));
    }
  }
  return Array.from(set);
}

interface Props {
  daysIdle?: number | null;
  matchCount: number;
  onFindPartner: () => void;
  partners: DiscoverPartner[];
}

function sublineFor(daysIdle: Props["daysIdle"], matchCount: number): string {
  if (daysIdle && daysIdle >= 7) {
    return `You haven't scheduled an S&S moment in ${daysIdle} days.`;
  }
  return matchCount > 0
    ? "Pick a buddy and break the ice."
    : "No new matches just now — check back soon.";
}

export function HeroNoMeetup({
  matchCount,
  partners,
  daysIdle,
  onFindPartner,
}: Props) {
  const langCodes = uniqueLanguageCodes(partners).slice(0, 4);
  const subline = sublineFor(daysIdle, matchCount);

  return (
    <View>
      <Text
        className="text-brand-foreground font-jakarta"
        style={{ fontSize: 38, lineHeight: 42 }}
      >
        Time for a{"\n"}fresh cup?
      </Text>
      <Text
        className="text-brand-muted-foreground font-manrope mt-3"
        style={{ fontSize: 15 }}
      >
        {subline}
      </Text>

      <View
        className="mt-8 rounded-3xl p-5"
        style={{ backgroundColor: CARD }}
        testID="find-partner-card"
      >
        <View className="flex-row items-center gap-4">
          <View
            className="items-center justify-center rounded-full"
            style={{ width: 56, height: 56, backgroundColor: GOLD }}
          >
            <Text className="font-jakarta" style={{ fontSize: 22 }}>
              {matchCount}
            </Text>
          </View>
          <View className="flex-1">
            <Text
              className="text-brand-foreground font-manrope-bold"
              style={{ fontSize: 16 }}
            >
              {matchCount === 1
                ? "1 new match waiting"
                : `${matchCount} new matches waiting`}
            </Text>
            {langCodes.length > 0 && (
              <Text
                className="text-brand-muted-foreground font-manrope mt-0.5"
                style={{ fontSize: 13 }}
              >
                {langCodes.join(", ")} native speakers
              </Text>
            )}
          </View>
        </View>
        <Pressable
          className="mt-4 items-center justify-center rounded-full"
          disabled={matchCount === 0}
          onPress={onFindPartner}
          style={{
            height: 52,
            backgroundColor: GOLD,
            opacity: matchCount === 0 ? 0.5 : 1,
          }}
          testID="find-partner-button"
        >
          <Text className="font-manrope-bold" style={{ fontSize: 16 }}>
            Find a buddy →
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
