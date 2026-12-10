// Pure projections for the Chats inbox: the ChatEntry discriminated union
// (inferred from `chat.listEntries`), the locked-conversation subtitle copy,
// and the open/locked counts. No React — mirrors
// `features/home/home-state.ts`.

import { assertNever } from "@/shared/assert-never";
import type { RouterOutputs } from "@/shared/trpc";

/** One row of the Chats inbox, exactly as `chat.listEntries` serves it. */
export type ChatEntry = RouterOutputs["chat"]["listEntries"][number];
export type OpenChatEntry = Extract<ChatEntry, { kind: "open" }>;
export type LockedChatEntry = Extract<ChatEntry, { kind: "locked" }>;
export type ConversationPhase = LockedChatEntry["phase"];

/** Subtitle shown under a locked conversation, per phase. */
export function conversationSubtitle(
  phase: ConversationPhase,
  partnerName: string
): string {
  const [firstName] = partnerName.split(" ");
  switch (phase) {
    case "scheduled":
      return "unlocks after you first meet up";
    case "awaiting_attendance":
      return "did you meet?";
    case "awaiting_partner_attendance":
      return `waiting for ${firstName} to confirm you met`;
    case "awaiting_my_optin":
      return "tap to keep in touch";
    case "awaiting_partner_optin":
      return `waiting for ${firstName} to enable chatting`;
    case "declined":
      return "chat won't open";
    default:
      return assertNever(phase);
  }
}

export function chatListCounts(entries: ChatEntry[]): {
  openCount: number;
  lockedCount: number;
} {
  return {
    openCount: entries.filter((e) => e.kind === "open").length,
    lockedCount: entries.filter((e) => e.kind === "locked").length,
  };
}
