import { Button } from "heroui-native";
import { Modal, Text, View } from "react-native";

import { formatDayTime } from "@/components/home/format";

interface Props {
  onDismiss: () => void;
  scheduledAt: Date | string;
  venueName: string;
  visible: boolean;
}

export function MeetupConfirmedModal({
  visible,
  venueName,
  scheduledAt,
  onDismiss,
}: Props) {
  return (
    <Modal
      animationType="slide"
      presentationStyle="fullScreen"
      visible={visible}
    >
      <View className="bg-background flex-1 items-center justify-center gap-6 px-8">
        <Text className="text-6xl">📅</Text>
        <Text className="text-foreground text-center text-3xl font-bold">
          Meetup confirmed!
        </Text>
        <View className="bg-muted w-full gap-2 rounded-2xl px-6 py-5">
          <View className="flex-row items-center gap-2">
            <Text className="text-muted-foreground w-16 text-sm">Where</Text>
            <Text
              className="text-foreground flex-1 font-semibold"
              testID="confirmed-venue"
            >
              {venueName}
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Text className="text-muted-foreground w-16 text-sm">When</Text>
            <Text
              className="text-foreground flex-1 font-semibold"
              testID="confirmed-datetime"
            >
              {formatDayTime(scheduledAt)}
            </Text>
          </View>
        </View>
        <Text className="text-muted-foreground text-center">
          You'll both receive a reminder closer to the time.
        </Text>
        <Button
          className="w-full"
          onPress={onDismiss}
          testID="meetup-confirmed-dismiss-btn"
          variant="primary"
        >
          <Button.Label>Got it</Button.Label>
        </Button>
      </View>
    </Modal>
  );
}
