import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProposeContent } from "@/components/meetup-flow-modal";

export default function ProposeMeetupScreen() {
  const { partnerId, partnerName } = useLocalSearchParams<{
    partnerId: string;
    partnerName: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      className="bg-background flex-1"
      style={{ flex: 1, paddingBottom: insets.bottom }}
    >
      <ProposeContent
        onDismiss={() => router.back()}
        partnerId={partnerId ?? ""}
        partnerName={partnerName ?? "buddy"}
      />
    </View>
  );
}
