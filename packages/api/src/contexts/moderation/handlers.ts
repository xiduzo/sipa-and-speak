/**
 * Moderation's own reactions to moderation domain events.
 *
 * Moderation only writes its own tables here: a removed Student's email goes on
 * the registration blocklist. The cascades into other contexts' data (cancel
 * meetup proposals, suspend / re-open / close conversations) belong to the
 * owners of that data — see `schedulingSubscribers` and
 * `conversationSubscribers` (ADR-0005). apps/server hands every list to the
 * outbox relay.
 */

import type {
  StudentRemovedEvent,
  Subscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { eq } from "drizzle-orm";
import { addEmailToBlocklist } from "./blocklist";

// #109 — Block removed Student's email from re-registration. Idempotent via
// `onConflictDoNothing` in addEmailToBlocklist.
async function blocklistRemovedEmail(
  event: StudentRemovedEvent
): Promise<void> {
  const [row] = await db
    .select({ email: user.email })
    .from(user)
    .where(eq(user.id, event.targetId))
    .limit(1);
  if (row?.email) {
    await addEmailToBlocklist(row.email);
  }
}

const blocklistOnRemoval: Subscriber<"StudentRemoved"> = {
  id: "moderation.blocklistRemovedEmail",
  event: "StudentRemoved",
  handle: blocklistRemovedEmail,
};

/** Moderation's own subscribers, for the outbox relay. No registration side effects. */
export const moderationSubscribers: SubscriberMap = [blocklistOnRemoval];
