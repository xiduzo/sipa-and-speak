import { Text, View } from "react-native";
import { CARD } from "@/shared/ui/tokens";
import { DARK, MUTED } from "./meetup-card-parts";

/** Empty state: no confirmed meetups and no pending proposals. */
export function NoMeetupsState() {
  return (
    <>
      <View
        className="mb-6 items-center justify-center rounded-full"
        style={{ width: 72, height: 72, backgroundColor: CARD }}
      >
        <Text style={{ fontSize: 32 }}>☕</Text>
      </View>
      <Text
        className="font-jakarta mb-2 text-center"
        style={{ fontSize: 24, color: DARK }}
      >
        No meetups yet
      </Text>
      <Text
        className="font-manrope text-center"
        style={{ fontSize: 14, color: MUTED, lineHeight: 20 }}
      >
        Propose a meetup to a match to get your coffee book started.
      </Text>
    </>
  );
}
