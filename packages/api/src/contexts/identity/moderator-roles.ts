import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { and, inArray, ne, sql } from "drizzle-orm";

/**
 * Bootstrap the `moderator` role from the MODERATOR_EMAILS allowlist. Runs at
 * api and worker startup. Idempotent, and it never demotes: removing an email
 * from the list does not take the role away (change the column for that).
 * Returns how many users were promoted.
 */
export async function ensureModeratorRoles(emails: string[]): Promise<number> {
  const normalized = [
    ...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
  ];
  if (normalized.length === 0) {
    return 0;
  }
  const promoted = await db
    .update(user)
    .set({ role: "moderator" })
    .where(
      and(
        inArray(sql`lower(${user.email})`, normalized),
        ne(user.role, "moderator")
      )
    )
    .returning({ id: user.id });
  if (promoted.length > 0) {
    console.info("[moderators] promoted from MODERATOR_EMAILS", {
      count: promoted.length,
    });
  }
  return promoted.length;
}
