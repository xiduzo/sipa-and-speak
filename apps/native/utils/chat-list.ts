// Pure projections for the Chats inbox: the ChatEntry discriminated union
// (as served by `chat.listEntries`), the locked-conversation subtitle copy,
// and the open/locked counts. No React — mirrors
// `components/home/home-state.ts`.

import { assertNever } from "./assert-never";

export type ConversationPhase =
  | "scheduled"
  | "awaiting_attendance"
  | "awaiting_partner_attendance"
  | "awaiting_my_optin"
  | "awaiting_partner_optin"
  | "declined";

export interface OpenChatEntry {
  conversationId: string;
  hasUnread: boolean;
  id: string;
  kind: "open";
  lastMessage: { content: string; createdAt: string | Date } | null;
  meetupId: string | null;
  partner: { id: string; name: string; image: string | null } | null;
}

export interface LockedChatEntry {
  id: string;
  kind: "locked";
  meetupAt: string;
  meetupId: string;
  partner: { id: string; name: string; image: string | null };
  phase: ConversationPhase;
  venue: { id: string; name: string; photoUrl: string | null };
}

export type ChatEntry = OpenChatEntry | LockedChatEntry;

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
