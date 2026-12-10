/**
 * Pure helpers for the messaging routers — only deep helpers worth extracting live here.
 * Shallow predicates have been inlined at their callsites.
 */

/**
 * The messaging unlock rule (#141): a meetup unlocks messaging when BOTH
 * participants have responded to the opt-in prompt AND both accepted.
 * A missing response (fewer than two rows, or `null`) never unlocks.
 *
 * This names the *unlock* rule only. It is distinct from the read-vs-send
 * ACCESS checks (`checkReadAccess` / `checkConversationAccess`), which stay
 * deliberately split per ADR-0004.
 */
export function isMutuallyOptedIn(
  responses: ReadonlyArray<"accept" | "decline" | null>
): boolean {
  return responses.length === 2 && responses.every((r) => r === "accept");
}

/**
 * #142 — The decline outcome: both participants have responded and at least
 * one declined. Complements `isMutuallyOptedIn` — once two responses exist,
 * exactly one of the two predicates holds.
 */
export function isOptInDeclineOutcome(
  responses: ReadonlyArray<"accept" | "decline" | null>
): boolean {
  return responses.length === 2 && !isMutuallyOptedIn(responses);
}

/**
 * #149 — Computes the new lastReadAt timestamp for a mark-as-read operation.
 * lastReadAt can only move forward — returns the later of existing and now.
 */
export function computeMarkReadAt(
  existingLastReadAt: Date | null,
  now: Date
): Date {
  if (existingLastReadAt === null) {
    return now;
  }
  return now > existingLastReadAt ? now : existingLastReadAt;
}

/**
 * #146 — Checks whether a sender is allowed to post in a conversation.
 * Returns `{ allowed: true, conv }` (the narrowed conversation) or
 * `{ allowed: false, error }`.
 */
export function checkConversationAccess<
  C extends {
    user1Id: string;
    user2Id: string;
    status: "open" | "suspended" | "closed";
  },
>(
  conv: C | undefined,
  senderId: string
):
  | { allowed: true; conv: C }
  | {
      allowed: false;
      error:
        | "CONVERSATION_NOT_FOUND"
        | "NOT_A_PARTICIPANT"
        | "CONVERSATION_NOT_OPEN";
    } {
  if (!conv) {
    return { allowed: false, error: "CONVERSATION_NOT_FOUND" };
  }
  const isParticipant = conv.user1Id === senderId || conv.user2Id === senderId;
  if (!isParticipant) {
    return { allowed: false, error: "NOT_A_PARTICIPANT" };
  }
  if (conv.status !== "open") {
    return { allowed: false, error: "CONVERSATION_NOT_OPEN" };
  }
  return { allowed: true, conv };
}

/**
 * #144 — Validates message content before persistence.
 * Returns `{ valid: true, trimmed }` on success or `{ valid: false, error }` on failure.
 */
export function validateMessageContent(
  content: string
):
  | { valid: true; trimmed: string }
  | { valid: false; error: "EMPTY_CONTENT" | "TOO_LONG" } {
  const trimmed = content.trim();
  if (!trimmed) {
    return { valid: false, error: "EMPTY_CONTENT" };
  }
  if (trimmed.length > 2000) {
    return { valid: false, error: "TOO_LONG" };
  }
  return { valid: true, trimmed };
}

/**
 * #148 — Determines whether a message is unread by the viewing student.
 * Own messages are always treated as read.
 * Partner messages are unread if their createdAt is after the viewer's lastReadAt.
 */
export function computeIsUnread(
  message: { senderId: string; createdAt: Date },
  viewerId: string,
  lastReadAt: Date | null
): boolean {
  if (message.senderId === viewerId) {
    return false; // own messages always read
  }
  if (lastReadAt === null) {
    return true; // no read record → all partner messages unread
  }
  return message.createdAt > lastReadAt;
}

/**
 * #151 — Checks whether a reader is allowed to fetch messages from a conversation.
 * Non-participants and suspended conversations both return NOT_A_PARTICIPANT to
 * avoid leaking whether the conversation exists.
 */
export function checkReadAccess(
  conv:
    | {
        user1Id: string;
        user2Id: string;
        status: "open" | "suspended" | "closed";
      }
    | undefined,
  readerId: string
): { allowed: true } | { allowed: false; error: "NOT_A_PARTICIPANT" } {
  if (!conv) {
    return { allowed: false, error: "NOT_A_PARTICIPANT" };
  }
  const isParticipant = conv.user1Id === readerId || conv.user2Id === readerId;
  if (!isParticipant) {
    return { allowed: false, error: "NOT_A_PARTICIPANT" };
  }
  if (conv.status !== "open") {
    return { allowed: false, error: "NOT_A_PARTICIPANT" };
  }
  return { allowed: true };
}

/**
 * Collapses chat-list entries to one row per partner. A user met more than once would otherwise
 * surface once per meetup/conversation. Precedence rules:
 *   - An `open` conversation always outranks a `locked` meetup card for the same partner,
 *     regardless of `sortAt`. Once a chat is unlocked it is a terminal state and must never be
 *     re-hidden behind a future-dated locked teaser (a new meet-up's `sortAt` is in the future).
 *   - When both entries are the same kind (two open chats, or two locked cards with no open chat),
 *     the most recently active entry (highest `sortAt`) wins.
 * Pre-meet locked cards for partners with NO open chat are unaffected — they still win against
 * other locked cards by `sortAt` and surface as locked.
 *
 * Entries with an unknown partner (`partner === null`) are always kept — there is nothing to
 * dedupe them against.
 *
 * Returns the set of kept entry keys, where a key is `${kind}-${id}` (matching the frontend's
 * list key). Callers filter their entries with `keptKeys.has(`${kind}-${id}`)`.
 */
export function keptEntryKeysByPartner(
  entries: Array<{
    kind: "open" | "locked";
    id: string;
    partner: { id: string } | null;
    sortAt: Date;
  }>
): Set<string> {
  const bestByPartner = new Map<
    string,
    { kind: "open" | "locked"; key: string; sortAt: Date }
  >();
  const keptKeys = new Set<string>();
  for (const entry of entries) {
    const key = `${entry.kind}-${entry.id}`;
    const partnerId = entry.partner?.id;
    if (!partnerId) {
      keptKeys.add(key); // unknown partner — nothing to dedupe against, always kept
      continue;
    }
    const current = bestByPartner.get(partnerId);
    if (!current) {
      bestByPartner.set(partnerId, {
        kind: entry.kind,
        key,
        sortAt: entry.sortAt,
      });
      continue;
    }
    // Open always beats locked for the same partner, regardless of sortAt.
    if (entry.kind !== current.kind) {
      if (entry.kind === "open") {
        bestByPartner.set(partnerId, {
          kind: entry.kind,
          key,
          sortAt: entry.sortAt,
        });
      }
      continue; // incoming is locked and current is open — keep current
    }
    // Same kind — fall back to most-recent-activity comparison.
    if (entry.sortAt.getTime() > current.sortAt.getTime()) {
      bestByPartner.set(partnerId, {
        kind: entry.kind,
        key,
        sortAt: entry.sortAt,
      });
    }
  }
  for (const { key } of bestByPartner.values()) {
    keptKeys.add(key);
  }
  return keptKeys;
}

/**
 * Phase a locked chat teaser is in. Drives copy + CTA on the chat list and locked detail screen.
 * - `scheduled`            — meetup confirmed, datetime in the future ("unlocks Friday at 10:30")
 * - `awaiting_attendance`  — meetup datetime passed, current student hasn't filed an attendance report
 * - `awaiting_partner_attendance` — current student reported attendance, but the meetup is still
 *   `confirmed` because the partner hasn't reported yet. A meetup only becomes `completed` once
 *   BOTH report (see #398). This is a non-interactive waiting state: re-prompting attendance is
 *   rejected as a duplicate, and the messaging opt-in handler rejects non-completed meetups.
 * - `awaiting_my_optin`    — meetup completed, current student hasn't responded to messaging opt-in
 * - `awaiting_partner_optin` — current student opted in, partner hasn't responded yet
 * - `declined`             — outcome already decided against opening (one declined, or `not_attended`)
 */
export type LockedPhase =
  | "scheduled"
  | "awaiting_attendance"
  | "awaiting_partner_attendance"
  | "awaiting_my_optin"
  | "awaiting_partner_optin"
  | "declined";

export function deriveLockedPhase(args: {
  meetupStatus: "confirmed" | "completed" | "not_attended";
  meetupAt: Date;
  now: Date;
  hasMyAttendanceReport: boolean;
  myOptIn: "accept" | "decline" | null;
  partnerOptIn: "accept" | "decline" | null;
}): LockedPhase {
  if (args.meetupStatus === "not_attended") {
    return "declined";
  }
  if (args.meetupStatus === "confirmed") {
    if (args.meetupAt > args.now) {
      return "scheduled";
    }
    if (!args.hasMyAttendanceReport) {
      return "awaiting_attendance";
    }
    // #398 — I've reported but the meetup is still `confirmed`, so the partner
    // hasn't reported yet. Don't re-prompt attendance (the server rejects the
    // duplicate) and don't advance to opt-in (rejected for non-completed meetups).
    return "awaiting_partner_attendance";
  }
  // completed
  if (args.myOptIn === "decline" || args.partnerOptIn === "decline") {
    return "declined";
  }
  if (args.myOptIn !== "accept") {
    return "awaiting_my_optin";
  }
  if (args.partnerOptIn !== "accept") {
    return "awaiting_partner_optin";
  }
  // edge: both accepted but conversation row not yet visible — surface as awaiting_partner so UI doesn't dead-end
  return "awaiting_partner_optin";
}
