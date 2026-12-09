import { db } from "@sip-and-speak/db";
import { message } from "@sip-and-speak/db/schema/conversation";
import { count, inArray } from "drizzle-orm";
import type { PersonalDataPurger } from "../../lib/personal-data";

/** Retention: messages a purged account authored (Conversation owns them). */
export const authoredMessagesPurger: PersonalDataPurger = {
  category: "messages",
  async count(userIds, q = db) {
    if (userIds.length === 0) {
      return 0;
    }
    const [row] = await q
      .select({ n: count() })
      .from(message)
      .where(inArray(message.senderId, userIds));
    return Number(row?.n ?? 0);
  },
  async purge(tx, userIds) {
    if (userIds.length === 0) {
      return 0;
    }
    const deleted = await tx
      .delete(message)
      .where(inArray(message.senderId, userIds))
      .returning({ id: message.id });
    return deleted.length;
  },
};
