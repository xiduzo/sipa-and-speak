import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { authClient } from "@/lib/auth-client";
import { formatChatSectionLabel, formatTime, startOfDayMs } from "@/lib/dates";
import { trpc } from "@/utils/trpc";

interface Message {
  content: string;
  conversationId: string;
  createdAt: Date | string;
  id: string;
  isUnread: boolean;
  senderId: string;
}

type Row =
  | { kind: "divider"; id: string; label: string }
  | { kind: "message"; id: string; message: Message };

function buildRows(messages: Message[]): Row[] {
  const rows: Row[] = [];
  let lastDay: number | null = null;
  for (const m of messages) {
    const day = startOfDayMs(m.createdAt);
    if (Number.isNaN(day)) {
      rows.push({ kind: "message", id: m.id, message: m });
      continue;
    }
    if (day !== lastDay) {
      rows.push({
        kind: "divider",
        id: `div-${day}`,
        label: formatChatSectionLabel(m.createdAt),
      });
      lastDay = day;
    }
    rows.push({ kind: "message", id: m.id, message: m });
  }
  return rows;
}

export default function ChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const { data: session } = authClient.useSession();
  const currentUserId = session?.user.id;

  const [content, setContent] = useState("");
  const [showEmptyHint, setShowEmptyHint] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);
  const queryClient = useQueryClient();

  // `mutate` is referentially stable across renders (TanStack Query).
  const { mutate: markRead } = useMutation(
    trpc.chat.markRead.mutationOptions()
  );
  const { mutate: setPresence } = useMutation(
    trpc.messaging.setPresence.mutationOptions()
  );

  useFocusEffect(
    useCallback(() => {
      markRead(
        { conversationId },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({
              queryKey: trpc.chat.getMessages.queryOptions({ conversationId })
                .queryKey,
            });
            // #422 — listEntries drives the chat-list yellow dot and the Chats
            // tab badge; without this the unread indicators linger until the
            // next refocus/refetch.
            void queryClient.invalidateQueries({
              queryKey: trpc.chat.listEntries.queryOptions().queryKey,
            });
          },
        }
      );

      setPresence({ conversationId, active: true });

      const appStateSub = AppState.addEventListener("change", (nextState) => {
        if (nextState === "background" || nextState === "inactive") {
          setPresence({ conversationId, active: false });
        } else if (nextState === "active") {
          setPresence({ conversationId, active: true });
        }
      });

      return () => {
        setPresence({ conversationId, active: false });
        appStateSub.remove();
      };
    }, [conversationId, markRead, setPresence, queryClient])
  );

  const { data } = useQuery(
    trpc.chat.getMessages.queryOptions(
      { conversationId },
      { refetchInterval: 5000 }
    )
  );

  const { data: entries } = useQuery(trpc.chat.listEntries.queryOptions());
  const partner = useMemo(() => {
    const entry = entries?.find(
      (e) => e.kind === "open" && e.id === conversationId
    );
    if (entry && entry.kind === "open") {
      return entry.partner;
    }
    return null;
  }, [entries, conversationId]);

  const messages = (data?.messages ?? []) as Message[];
  const rows = useMemo(() => buildRows(messages), [messages]);

  useEffect(() => {
    if (messages.length > 0) {
      listRef.current?.scrollToEnd({ animated: false });
    }
  }, [messages.length]);

  const sendMessage = useMutation(
    trpc.messaging.sendMessage.mutationOptions({
      // #444 — optimistically append the pending message so it shows instantly
      // instead of waiting for the 5s poll, then reconcile on settle.
      onMutate: async (variables) => {
        const messagesKey = trpc.chat.getMessages.queryOptions({
          conversationId: variables.conversationId,
        }).queryKey;
        await queryClient.cancelQueries({ queryKey: messagesKey });
        const previous = queryClient.getQueryData(messagesKey);
        const optimisticMessage = {
          id: `optimistic-${Date.now()}`,
          conversationId: variables.conversationId,
          senderId: currentUserId ?? "",
          content: variables.content,
          createdAt: new Date().toISOString(),
          isUnread: false,
        };
        queryClient.setQueryData(messagesKey, (old) => {
          if (!old) {
            return old;
          }
          return {
            ...old,
            messages: [
              ...old.messages,
              optimisticMessage as (typeof old.messages)[number],
            ],
          };
        });
        return { previous, messagesKey };
      },
      onSuccess: () => {
        setContent("");
        setSendError(null);
      },
      onError: (err, _variables, context) => {
        // Roll back the optimistic message; the unsent text stays in the input.
        if (context) {
          queryClient.setQueryData(context.messagesKey, context.previous);
        }
        setSendError(err.message);
      },
      onSettled: (_data, _err, variables) => {
        // Reconcile the optimistic row with the real server row.
        void queryClient.invalidateQueries({
          queryKey: trpc.chat.getMessages.queryOptions({
            conversationId: variables.conversationId,
          }).queryKey,
        });
      },
    })
  );

  function handleSend() {
    if (!content.trim()) {
      setShowEmptyHint(true);
      return;
    }
    setShowEmptyHint(false);
    setSendError(null);
    sendMessage.mutate({ conversationId, content: content.trim() });
  }

  function handleChangeText(text: string) {
    setContent(text);
    if (text.trim()) {
      setShowEmptyHint(false);
    }
  }

  const { isPending } = sendMessage;
  const partnerInitial = (partner?.name?.trim()?.[0] ?? "?").toUpperCase();

  return (
    <View
      className="bg-brand-background flex-1"
      style={{ paddingTop: insets.top }}
    >
      <View className="flex-row items-center gap-3 px-4 py-3">
        <TouchableOpacity
          accessibilityLabel="Back"
          hitSlop={12}
          onPress={() => router.back()}
          testID="chat-back-btn"
        >
          <Ionicons color="#2C1810" name="arrow-back" size={24} />
        </TouchableOpacity>
        <View className="bg-brand-muted h-11 w-11 items-center justify-center overflow-hidden rounded-full">
          {partner?.image ? (
            <Image
              className="h-11 w-11 rounded-full"
              source={{ uri: partner.image }}
            />
          ) : (
            <Text className="text-brand-foreground font-manrope-bold text-lg">
              {partnerInitial}
            </Text>
          )}
        </View>
        <View className="flex-1">
          <Text className="text-brand-foreground font-manrope-bold text-base">
            {partner?.name ?? "Chat"}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-1.5">
            <View className="bg-brand-green h-1.5 w-1.5 rounded-full" />
            <Text className="text-brand-muted-foreground font-manrope text-xs">
              open chat
            </Text>
          </View>
        </View>
        <TouchableOpacity
          accessibilityLabel="Conversation info"
          disabled={!partner}
          hitSlop={12}
          // #443 — open the partner's profile (languages, interests, photo)
          // via the existing /partner/[id] details screen.
          onPress={() => {
            if (!partner) {
              return;
            }
            router.push({
              pathname: "/partner/[id]",
              params: { id: partner.id },
            });
          }}
          testID="chat-info-btn"
        >
          <Ionicons
            color="#6F605B"
            name="information-circle-outline"
            size={24}
          />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 8 : 0}
      >
        <FlatList
          contentContainerStyle={{ paddingVertical: 8 }}
          data={rows}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View
              className="flex-1 items-center justify-center px-8 py-16"
              testID="empty-conversation-state"
            >
              <Text className="text-brand-muted-foreground font-manrope text-center text-base">
                No messages yet. Say hi to start the conversation!
              </Text>
            </View>
          }
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: false })
          }
          ref={listRef}
          renderItem={({ item }) => {
            if (item.kind === "divider") {
              return (
                <View className="my-3 items-center">
                  <Text className="text-brand-muted-foreground font-manrope-semi text-[11px] tracking-widest">
                    {item.label}
                  </Text>
                </View>
              );
            }
            const msg = item.message;
            const isMine = msg.senderId === currentUserId;
            return (
              <View
                className={`mx-4 my-1 max-w-[78%] rounded-3xl px-4 py-2.5 ${
                  isMine
                    ? "bg-brand-gold self-end"
                    : "bg-brand-muted self-start"
                }`}
                testID="message-bubble"
              >
                {!isMine && (
                  <Text
                    className="text-brand-muted-foreground font-manrope mb-0.5 text-[11px]"
                    testID="message-sender"
                  >
                    {partner?.name ?? "Match"}
                  </Text>
                )}
                <Text
                  className={`font-manrope text-brand-foreground ${
                    msg.isUnread && !isMine ? "font-manrope-semi" : ""
                  }`}
                >
                  {msg.content}
                </Text>
                <View className="mt-0.5 flex-row items-center justify-end gap-1">
                  {msg.isUnread && !isMine && (
                    <View
                      className="bg-brand-primary h-1.5 w-1.5 rounded-full"
                      testID="unread-indicator"
                    />
                  )}
                  <Text
                    className="text-brand-foreground/50 font-manrope text-[10px]"
                    testID="message-timestamp"
                  >
                    {formatTime(msg.createdAt)}
                  </Text>
                </View>
              </View>
            );
          }}
          testID="message-list"
        />

        <View
          className="gap-2 px-4 pt-2"
          style={{ paddingBottom: insets.bottom + 8 }}
        >
          {showEmptyHint ? (
            <Text
              className="font-manrope text-sm text-red-500"
              testID="empty-hint"
            >
              Message cannot be empty.
            </Text>
          ) : null}
          {sendError ? (
            <Text className="font-manrope text-sm text-red-500">
              {sendError}
            </Text>
          ) : null}
          <View className="flex-row items-center gap-2">
            <View className="border-brand-border flex-1 rounded-full border bg-white px-5 py-1">
              <TextInput
                accessibilityLabel="Message input"
                className="text-brand-foreground font-manrope py-2 text-base"
                editable={!isPending}
                multiline
                onChangeText={handleChangeText}
                placeholder="Type a message…"
                placeholderTextColor="#6F605B"
                // #442 — cap the height so long/pasted messages scroll inside
                // the textbox instead of growing past the screen.
                style={{ maxHeight: 120 }}
                testID="message-input"
                value={content}
              />
            </View>
            <TouchableOpacity
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: isPending }}
              className="bg-brand-gold h-12 w-12 items-center justify-center rounded-full"
              disabled={isPending}
              onPress={handleSend}
              testID="send-btn"
            >
              <Ionicons color="#2C1810" name="arrow-up" size={22} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
