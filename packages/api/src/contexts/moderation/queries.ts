/**
 * Moderation's public read surface for other contexts (ADR-0005). Callers never
 * query the moderation tables themselves.
 */
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { studentComment } from "@sip-and-speak/db/schema/moderation";
import { eq } from "drizzle-orm";
import type { Queryable } from "../../unit-of-work";

export interface PublicStudentComment {
  /** null when the author's user row no longer exists. */
  authorName: string | null;
  content: string;
  createdAt: Date;
  id: string;
}

/** Comments other Students left about `targetId`, oldest first. */
export function getPublicCommentsForUser(
  targetId: string,
  q: Queryable = db
): Promise<PublicStudentComment[]> {
  return q
    .select({
      id: studentComment.id,
      content: studentComment.content,
      createdAt: studentComment.createdAt,
      authorName: user.name,
    })
    .from(studentComment)
    .leftJoin(user, eq(studentComment.authorId, user.id))
    .where(eq(studentComment.targetId, targetId))
    .orderBy(studentComment.createdAt);
}
