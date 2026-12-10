/**
 * Matching's public query and command surface for other contexts (ADR-0005).
 * Scheduling checks the match before a proposal and promotes it when a meetup
 * completes; it never touches the matching tables itself.
 */
import { db } from "@sip-and-speak/db";
import { studentMatch } from "@sip-and-speak/db/schema/matching";
import { and, eq, or } from "drizzle-orm";
import type { Queryable, Tx } from "../../unit-of-work";

function pairCondition(a: string, b: string) {
  return or(
    and(eq(studentMatch.studentAId, a), eq(studentMatch.studentBId, b)),
    and(eq(studentMatch.studentAId, b), eq(studentMatch.studentBId, a))
  );
}

/** Whether a StudentMatch row exists for the pair, in either direction. */
export async function isMatchedPair(
  a: string,
  b: string,
  q: Queryable = db
): Promise<boolean> {
  const rows = await q
    .select({ id: studentMatch.id })
    .from(studentMatch)
    .where(pairCondition(a, b))
    .limit(1);
  return rows.length > 0;
}

/**
 * Promote the pair's StudentMatch to `connected` after their Sip&Speak moment
 * completed. Runs in the CALLER's transaction: the meetup's completion and the
 * promotion are one business fact and must commit or roll back together.
 *
 * Returns whether a match was promoted (false when the pair has no match row,
 * e.g. after an unmatch).
 */
export async function promoteMatchOnMomentCompleted(
  tx: Tx,
  a: string,
  b: string
): Promise<boolean> {
  const [matchRecord] = await tx
    .select({ id: studentMatch.id })
    .from(studentMatch)
    .where(pairCondition(a, b))
    .limit(1);
  if (!matchRecord) {
    return false;
  }
  await tx
    .update(studentMatch)
    .set({ status: "connected" })
    .where(eq(studentMatch.id, matchRecord.id));
  return true;
}
