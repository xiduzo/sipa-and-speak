import { Button } from "heroui-native";
import { useState } from "react";
import { Modal, Text, View } from "react-native";

import { MeetupFlowModal } from "@/components/meetup-flow-modal";

interface Props {
  onDismiss: () => void;
  partnerId: string;
  partnerName: string;
  visible: boolean;
}

export function MatchCelebrationModal({
  visible,
  partnerName,
  partnerId,
  onDismiss,
}: Props) {
  const [showProposeModal, setShowProposeModal] = useState(false);

  return (
    <>
      <Modal
        animationType="slide"
        presentationStyle="fullScreen"
        visible={visible}
      >
        <View className="bg-background flex-1 items-center justify-center gap-6 px-8">
          <Text className="text-6xl">🎉</Text>
          <Text className="text-foreground text-center text-3xl font-bold">
            It's a match!
          </Text>
          <Text className="text-muted-foreground text-center text-lg">
            You and {partnerName} are now matched. Propose a meetup to start
            practising together.
          </Text>
          <View className="w-full gap-3">
            <Button
              onPress={() => {
                onDismiss();
                setShowProposeModal(true);
              }}
              testID="celebration-propose-btn"
              variant="primary"
            >
              <Button.Label>Propose a meetup</Button.Label>
            </Button>
            <Button
              onPress={onDismiss}
              testID="celebration-dismiss-btn"
              variant="ghost"
            >
              <Button.Label>Maybe later</Button.Label>
            </Button>
          </View>
        </View>
      </Modal>
      <MeetupFlowModal
        mode={
          showProposeModal ? { type: "propose", partnerId, partnerName } : null
        }
        onDismiss={() => setShowProposeModal(false)}
      />
    </>
  );
}
