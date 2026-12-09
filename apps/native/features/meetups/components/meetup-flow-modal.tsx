import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "@/shared/colors";
import { MUTED } from "./meetup-flow-ui";
import { ProposeContent } from "./propose-content";
import { RescheduleContent } from "./reschedule-content";
import { RespondContent } from "./respond-content";

export type MeetupFlowMode =
  | { type: "propose"; partnerId: string; partnerName: string }
  | { type: "respond"; meetupId?: string }
  | {
      type: "reschedule";
      meetupId: string;
      currentVenueId: string;
      currentScheduledAt: Date | string;
    };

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
