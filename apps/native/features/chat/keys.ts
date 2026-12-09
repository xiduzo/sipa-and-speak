/**
 * Which cached queries a chat change touches. Mutations and foreground pushes
 * call these helpers; nothing else in the app calls `invalidateQueries` for
 * chat data.
 */
import type { QueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

/** The messages of one conversation (thread view). */
export function invalidateConversation(
  queryClient: QueryClient,
  conversationId: string
): void {
  void queryClient.invalidateQueries({
    queryKey: trpc.chat.getMessages.queryOptions({ conversationId }).queryKey,
  });
}

/** The chat list: unread dots, the Chats tab badge, locked entries. */
export function invalidateChatList(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: trpc.chat.listEntries.queryOptions().queryKey,
  });
}

/**
 * A locked chat changed (opt-in answered, attendance reported). The entry
 * comes from the confirmed meetup, so the meetup list refreshes too.
 */
export function invalidateLockedChat(queryClient: QueryClient): void {
  invalidateChatList(queryClient);
  void queryClient.invalidateQueries({
    queryKey: trpc.meetup.getConfirmed.queryOptions().queryKey,
  });
}

/** Everything chat shows: the list and every open thread. */
export function invalidateChat(queryClient: QueryClient): void {
  invalidateChatList(queryClient);
  void queryClient.invalidateQueries({
    queryKey: trpc.chat.getMessages.queryKey(),
  });
}
