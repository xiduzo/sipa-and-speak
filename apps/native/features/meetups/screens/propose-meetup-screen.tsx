import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProposeContent } from "@/features/meetups/components/propose-content";

export default function ProposeMeetupScreen() {
  // Route params are absent when the screen is opened without them.
  const params: { partnerId?: string; partnerName?: string } =
    useLocalSearchParams();
  const { partnerId, partnerName } = params;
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
