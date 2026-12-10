/**
 * The Student's moderation status, read from `user` (the auth shared kernel).
 *
 * Cascade subscribers in several contexts re-check it before they change their
 * own data, so a retried delivery that lands after a later moderation action
 * (e.g. a StudentSuspended retry after the suspension was already lifted) does
 * not undo that action.
 */
import { user } from "@sip-and-speak/db/schema/auth";
import { eq } from "drizzle-orm";
import type { Queryable } from "../unit-of-work";

export type StudentStatus = "active" | "suspended" | "removed";

export async function currentStudentStatus(
  q: Queryable,
  studentId: string
): Promise<StudentStatus | null> {
  const [row] = await q
    .select({ studentStatus: user.studentStatus })
    .from(user)
    .where(eq(user.id, studentId))
    .limit(1);
  return (row?.studentStatus as StudentStatus | undefined) ?? null;
}
