import { db } from "@sip-and-speak/db";
import { studentComment } from "@sip-and-speak/db/schema/moderation";
import { count, inArray, or } from "drizzle-orm";
import type { PersonalDataPurger } from "../../lib/personal-data";

const aboutOrBy = (userIds: string[]) =>
  or(
    inArray(studentComment.authorId, userIds),
    inArray(studentComment.targetId, userIds)
  );

/**
 * Retention: comments a purged account wrote or received (Moderation owns
 * them). Flags (`user_flag`) stay: they are the moderation record.
 */
export const commentsPurger: PersonalDataPurger = {
  category: "comments",
  async count(userIds, q = db) {
    if (userIds.length === 0) {
      return 0;
    }
    const [row] = await q
      .select({ n: count() })
      .from(studentComment)
      .where(aboutOrBy(userIds));
    return Number(row?.n ?? 0);
  },
  async purge(tx, userIds) {
    if (userIds.length === 0) {
      return 0;
    }
    const deleted = await tx
      .delete(studentComment)
      .where(aboutOrBy(userIds))
      .returning({ id: studentComment.id });
    return deleted.length;
  },
};
