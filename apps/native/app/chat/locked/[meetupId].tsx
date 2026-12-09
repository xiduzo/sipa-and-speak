import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Text, TouchableOpacity, View } from "react-native";

import { Container } from "@/components/container";
import { colors } from "@/lib/colors";
import { assertNever } from "@/utils/assert-never";
import type { ConversationPhase, LockedChatEntry } from "@/utils/chat-list";
import { firstInitial } from "@/utils/profile-presentation";
import { queryClient, trpc } from "@/utils/trpc";

function copyForPhase(phase: ConversationPhase, partnerFirstName: string) {
  switch (phase) {
    case "scheduled":
      return {
        headline: "Meet first. Message after.",
        body: "Chat opens after you both meet and choose to keep in touch.",
        cta: "See meetup details",
      };
    case "awaiting_attendance":
      return {
        headline: "Did you show up?",
        body: "Confirm attendance to unlock the chat.",
        cta: "Report attendance",
      };
    case "awaiting_partner_attendance":
      return {
        headline: `Waiting for ${partnerFirstName} to confirm you met`,
        body: "You've confirmed. The chat opens once they confirm too.",
        cta: "See meetup details",
      };
    case "awaiting_my_optin":
      return {
        headline: "Would you like to chat and keep in touch?",
        body: "Chat opens as soon as you both say yes.",
        cta: "Open meetup",
      };
    case "awaiting_partner_optin":
      return {
        headline: `Waiting for ${partnerFirstName} to enable chatting`,
        body: "You said yes. Chat opens when they reply too.",
        cta: "See meetup details",
      };
    case "declined":
      return {
        headline: "This chat won't open",
        body: "One of you decided not to continue. No hard feelings.",
        cta: "Back to chats",
      };
    default:
      return assertNever(phase);
  }
}

function headerSubtitle(phase: ConversationPhase): string {
  if (phase === "scheduled") {
    return "locked · meet first";
  }
  if (phase === "awaiting_attendance") {
    return "locked · awaiting attendance";
  }
  if (phase === "awaiting_partner_attendance") {
    return "locked · waiting on partner";
  }
  if (phase === "awaiting_my_optin") {
    return "locked · rate to unlock";
  }
  if (phase === "awaiting_partner_optin") {
    return "locked · waiting to enable chatting";
  }
  return "won't open";
}

const FAKE_BUBBLES: Array<{
  id: string;
  width: number;
  align: "left" | "right";
}> = [
  { id: "bubble-1", width: 180, align: "left" },
  { id: "bubble-2", width: 220, align: "right" },
  { id: "bubble-3", width: 140, align: "left" },
  { id: "bubble-4", width: 96, align: "left" },
];

export default function LockedChatScreen() {
  const { meetupId } = useLocalSearchParams<{ meetupId: string }>();
  const router = useRouter();

  const {
    data: entries = [],
    status,
    fetchStatus,
  } = useQuery(trpc.chat.listEntries.queryOptions());
  // Equivalent to TanStack's `isLoading` (first load in flight).
  const isLoading = status === "pending" && fetchStatus === "fetching";
  const entry = (entries as Array<LockedChatEntry | { kind: "open" }>).find(
    (e): e is LockedChatEntry => e.kind === "locked" && e.meetupId === meetupId
  );

  const optInMutation = useMutation(
    trpc.messaging.respondToOptIn.mutationOptions({
      onSuccess: (data) => {
        void queryClient.invalidateQueries(
          trpc.chat.listEntries.queryOptions()
        );
        void queryClient.invalidateQueries(
          trpc.meetup.getConfirmed.queryOptions()
        );
        // Both opted in → the locked entry is gone and a real conversation
        // exists. Route into it instead of stranding on "Chat not available".
        if (data.conversationId) {
          router.replace(`/chat/${data.conversationId}`);
        }
      },
      onError: (err) => Alert.alert("Couldn't save", err.message),
    })
  );

  const reportAttendanceMutation = useMutation(
    trpc.meetup.reportAttendance.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries(
          trpc.chat.listEntries.queryOptions()
        );
        void queryClient.invalidateQueries(
          trpc.meetup.getConfirmed.queryOptions()
        );
      },
      onError: (err) => Alert.alert("Couldn't save", err.message),
    })
  );

  if (isLoading) {
    return (
      <Container isScrollable={false}>
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted-foreground">Loading…</Text>
        </View>
      </Container>
    );
  }

  if (!entry) {
    return (
      <Container isScrollable={false}>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-foreground mb-2 text-base font-semibold">
            Chat not available
          </Text>
          <Text className="text-muted-foreground text-center">
            This meetup may have been cancelled or already opened.
          </Text>
          <TouchableOpacity
            className="bg-foreground mt-6 rounded-full px-6 py-3"
            onPress={() => router.back()}
          >
            <Text className="text-background font-semibold">Back</Text>
          </TouchableOpacity>
        </View>
      </Container>
    );
  }

  const partnerFirst = entry.partner.name.split(" ")[0] ?? entry.partner.name;
  const copy = copyForPhase(entry.phase, partnerFirst);
  const subtitle = headerSubtitle(entry.phase);

  function handleCta() {
    if (entry?.phase === "declined") {
      router.back();
      return;
    }
    router.push("/(tabs)/confirmed-meetups");
  }

  const renderActions = () => {
    if (entry.phase === "awaiting_my_optin") {
      return (
        <View className="gap-2">
          <TouchableOpacity
            className="items-center rounded-full py-3.5"
            disabled={optInMutation.isPending}
            onPress={() =>
              optInMutation.mutate({
                meetupId: entry.meetupId,
                response: "accept",
              })
            }
            style={{
              backgroundColor: colors.brandForeground,
              opacity: optInMutation.isPending ? 0.6 : 1,
            }}
            testID="opt-in-cta"
          >
            <Text className="text-background font-semibold">
              Yes, keep in touch
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="items-center rounded-full border py-3.5"
            disabled={optInMutation.isPending}
            onPress={() =>
              optInMutation.mutate({
                meetupId: entry.meetupId,
                response: "decline",
              })
            }
            style={{
              borderColor: colors.brandForeground,
              opacity: optInMutation.isPending ? 0.6 : 1,
            }}
            testID="opt-in-decline"
          >
            <Text className="text-foreground font-semibold">No thanks</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (entry.phase === "awaiting_attendance") {
      return (
        <View className="gap-2">
          <TouchableOpacity
            className="items-center rounded-full py-3.5"
            disabled={reportAttendanceMutation.isPending}
            onPress={() =>
              reportAttendanceMutation.mutate({
                meetupId: entry.meetupId,
                attended: true,
              })
            }
            style={{
              backgroundColor: colors.brandForeground,
              opacity: reportAttendanceMutation.isPending ? 0.6 : 1,
            }}
            testID="attendance-yes"
          >
            <Text className="text-background font-semibold">We met up</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="items-center rounded-full border py-3.5"
            disabled={reportAttendanceMutation.isPending}
            onPress={() =>
              reportAttendanceMutation.mutate(
                { meetupId: entry.meetupId, attended: false },
                {
                  onSuccess: () =>
                    // #27 — offer to schedule another moment with the same buddy.
                    Alert.alert(
                      "No worries",
                      `Want to set up another moment with ${entry.partner.name}?`,
                      [
                        { text: "Not now", style: "cancel" },
                        {
                          text: "Propose again",
                          onPress: () =>
                            router.push({
                              pathname: "/propose-meetup",
                              params: {
                                partnerId: entry.partner.id,
                                partnerName: entry.partner.name,
                              },
                            }),
                        },
                      ]
                    ),
                }
              )
            }
            style={{
              borderColor: colors.brandForeground,
              opacity: reportAttendanceMutation.isPending ? 0.6 : 1,
            }}
            testID="attendance-no"
          >
            <Text className="text-foreground font-semibold">We didn't</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <TouchableOpacity
        className="bg-brand-foreground items-center rounded-full py-3.5"
        onPress={handleCta}
        testID="locked-cta"
      >
        <Text className="text-background font-semibold">{copy.cta}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <Container isScrollable={false}>
      <View
        className="border-border flex-row items-center border-b px-4 py-3"
        testID="locked-chat-header"
      >
        <TouchableOpacity className="mr-3" onPress={() => router.back()}>
          <Ionicons color="#2C1810" name="chevron-back" size={24} />
        </TouchableOpacity>
        <View className="bg-muted mr-3 h-10 w-10 items-center justify-center rounded-full">
          <Text className="text-foreground font-bold">
            {firstInitial(entry.partner.name)}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="text-foreground text-base font-bold">
            {entry.partner.name}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-1">
            <View className="bg-brand-green h-1.5 w-1.5 rounded-full" />
            <Text
              className="text-muted-foreground text-xs"
              testID="locked-status"
            >
              {subtitle}
            </Text>
          </View>
        </View>
        <Ionicons color="#6F605B" name="information-circle-outline" size={22} />
      </View>

      <View className="flex-1 px-4 py-6" testID="fake-bubbles">
        {FAKE_BUBBLES.map((b) => (
          <View
            className={`bg-muted/60 my-1 h-9 rounded-2xl ${b.align === "right" ? "self-end" : "self-start"}`}
            key={b.id}
            style={{ width: b.width, opacity: 0.5 }}
          />
        ))}
      </View>

      <View
        className="bg-brand-gold mx-4 mb-6 rounded-3xl p-4"
        testID="locked-card"
      >
        <View className="mb-4 flex-row items-start gap-3">
          <View
            className="h-11 w-11 items-center justify-center rounded-full"
            style={{ backgroundColor: colors.black08 }}
          >
            <Ionicons
              color={colors.brandForeground}
              name="lock-closed"
              size={20}
            />
          </View>
          <View className="flex-1">
            <Text className="text-foreground text-lg leading-tight font-bold">
              {copy.headline}
            </Text>
            <Text className="text-foreground/80 mt-1 text-sm">{copy.body}</Text>
          </View>
        </View>

        {renderActions()}
      </View>
    </Container>
  );
}
