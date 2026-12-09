import { db } from "@sip-and-speak/db";
import {
  conversation,
  messagingOptIn,
} from "@sip-and-speak/db/schema/conversation";
import { eq, inArray, or } from "drizzle-orm";
import type { Queryable } from "../../unit-of-work";
import { isMutuallyOptedIn } from "./messaging-utils";

export interface MeetupMessagingState {
  conversationId: string | null;
  mine: "accept" | "decline" | null;
  /** The messaging unlock rule (#141) applied to (mine, partner) — see `isMutuallyOptedIn`. */
  mutuallyOptedIn: boolean;
  partner: "accept" | "decline" | null;
}

/**
 * Per-meetup messaging state for the given meetups of a Student, from that
 * Student's perspective (`mine` vs `partner`). Owned by the Conversation context
 * so other contexts (Scheduling) don't query conversation/messagingOptIn tables
 * directly; the caller names the meetups, so this never reads Scheduling's.
 */
export async function getMessagingStateForMeetups(
  userId: string,
  meetupIds: string[],
  q: Queryable = db
): Promise<Map<string, MeetupMessagingState>> {
  const [optIns, conversations] = await Promise.all([
    meetupIds.length > 0
      ? q
          .select({
            meetupId: messagingOptIn.meetupId,
            studentId: messagingOptIn.studentId,
            response: messagingOptIn.response,
          })
          .from(messagingOptIn)
          .where(inArray(messagingOptIn.meetupId, meetupIds))
      : Promise.resolve([]),
    q
      .select({ meetupId: conversation.meetupId, id: conversation.id })
      .from(conversation)
      .where(
        or(eq(conversation.user1Id, userId), eq(conversation.user2Id, userId))
      ),
  ]);

  const result = new Map<string, MeetupMessagingState>();

  const emptyEntry = (): MeetupMessagingState => ({
    mine: null,
    partner: null,
    mutuallyOptedIn: false,
    conversationId: null,
  });

  for (const row of optIns) {
    const entry = result.get(row.meetupId) ?? emptyEntry();
    if (row.studentId === userId) {
      entry.mine = row.response;
    } else {
      entry.partner = row.response;
    }
    result.set(row.meetupId, entry);
  }

  for (const c of conversations) {
    if (c.meetupId === null) {
      continue;
    }
    const entry = result.get(c.meetupId) ?? emptyEntry();
    entry.conversationId = c.id;
    result.set(c.meetupId, entry);
  }

  for (const entry of result.values()) {
    entry.mutuallyOptedIn = isMutuallyOptedIn([entry.mine, entry.partner]);
  }

  return result;
}
