import { Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import type { MyMatch } from "./home-state";
import { CARD, GOLD } from "./tokens";

interface Props {
  match: MyMatch;
  onPropose: () => void;
  onViewProfile: () => void;
}

export function HeroMatchFound({ match, onPropose, onViewProfile }: Props) {
  return (
    <View>
      <Text
        className="font-manrope-semi text-brand-muted-foreground tracking-widest"
        style={{ fontSize: 12 }}
      >
        NEW MATCH
      </Text>

      <View
        className="mt-3 rounded-3xl p-5"
        style={{ backgroundColor: "#FFFFFF" }}
        testID="hero-matchfound"
      >
        <View className="flex-row items-center gap-4">
          <Avatar
            fontSize={26}
            image={match.partnerPhotoUrl}
            name={match.partnerName}
            single
            size={64}
            tone="#E2C5BD"
          />
          <View className="flex-1">
            <Text
              className="text-brand-foreground font-jakarta"
              style={{ fontSize: 22 }}
            >
              {match.partnerName}
            </Text>
          </View>
        </View>

        <Pressable
          className="mt-5 items-center justify-center rounded-full"
          onPress={onPropose}
          style={{ height: 52, backgroundColor: GOLD }}
          testID="propose-meetup-cta"
        >
          <Text className="font-manrope-bold" style={{ fontSize: 16 }}>
            Propose a meetup →
          </Text>
        </Pressable>

        <Pressable
          className="mt-3 items-center"
          onPress={onViewProfile}
          testID="view-profile-link"
        >
          <Text
            className="text-brand-muted-foreground font-manrope"
            style={{ fontSize: 14 }}
          >
            See full profile
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

// Re-export used colors so consumers don't need separate import.
export { CARD as MATCHFOUND_CARD };
