/**
 * Data retention (SPEC "Data Retention & Privacy"), owned by Identity and run
 * nightly by the `identity.retention` job (03:00 Europe/Amsterdam).
 *
 * 1. **Inactive profiles** — no activity for `INACTIVE_AFTER_DAYS` (1 year) →
 *    soft-deleted through the normal `softDeleteAccount` path (PII scrubbed,
 *    access revoked, `AccountDeleted` recorded so Scheduling and Conversation
 *    clean up).
 *    "Last activity" is the latest of `user.created_at`, `user.updated_at`
 *    and the `updated_at` of any of the user's sessions (Better-Auth refreshes
 *    a session's `updated_at` when it is used, at most once per `updateAge`,
 *    1 day by default). A user with a session touched within the year is
 *    active. Moderators and already-deleted accounts are never selected.
 * 2. **Purge** — accounts soft-deleted at least `PURGE_AFTER_DELETION_DAYS`
 *    (60) days ago and not yet purged → their remaining personal data is hard
 *    deleted: Identity's profile rows (language profile, languages, interests)
 *    and device tokens, plus every injected `PersonalDataPurger` (messages
 *    they wrote, comments by or about them), and `user.purged_at` is stamped,
 *    all in one transaction. The scrubbed `user` row stays: meetups, matches
 *    and conversations of the OTHER student still reference it.
 *
 * GUARDED: `RETENTION_MODE` defaults to `dry-run`, which changes nothing and
 * only logs what enforce would do, per category. Set `enforce` explicitly.
 */
import { db } from "@sip-and-speak/db";
import { session, user } from "@sip-and-speak/db/schema/auth";
import {
  languageProfile,
  userDeviceToken,
  userInterest,
  userLanguage,
} from "@sip-and-speak/db/schema/identity";
import {
  and,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  notInArray,
} from "drizzle-orm";
import type { JobHandlers } from "../../jobs/registry";
import type { PersonalDataPurger } from "../../lib/personal-data";
import type { Queryable } from "../../unit-of-work";
import { commitAndEmit } from "../../unit-of-work";
import { softDeleteAccount } from "./profile";

export type RetentionMode = "dry-run" | "enforce";

/** SPEC: inactive profiles are deleted after 1 year. */
export const INACTIVE_AFTER_DAYS = 365;
/** SPEC: on account deletion all data is disposed within 60 days. */
export const PURGE_AFTER_DELETION_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Students with no activity since `now − INACTIVE_AFTER_DAYS`. */
export async function selectInactiveAccounts(
  now: Date,
  q: Queryable = db
): Promise<string[]> {
  const cutoff = new Date(now.getTime() - INACTIVE_AFTER_DAYS * DAY_MS);
  const recentlyActive = q
    .select({ userId: session.userId })
    .from(session)
    .where(gte(session.updatedAt, cutoff));
  const rows = await q
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        isNull(user.deletedAt),
        eq(user.role, "student"),
        lt(user.createdAt, cutoff),
        lt(user.updatedAt, cutoff),
        notInArray(user.id, recentlyActive)
      )
    );
  return rows.map((r) => r.id);
}

/** Accounts soft-deleted at least `PURGE_AFTER_DELETION_DAYS` ago, not purged yet. */
export async function selectAccountsDueForPurge(
  now: Date,
  q: Queryable = db
): Promise<string[]> {
  const cutoff = new Date(now.getTime() - PURGE_AFTER_DELETION_DAYS * DAY_MS);
  const rows = await q
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        isNotNull(user.deletedAt),
        lte(user.deletedAt, cutoff),
        isNull(user.purgedAt)
      )
    );
  return rows.map((r) => r.id);
}

/** Identity's own personal-data tables, as purgers. */
function identityPurgers(): PersonalDataPurger[] {
  const tables = [
    { category: "deviceTokens", table: userDeviceToken },
    { category: "languages", table: userLanguage },
    { category: "interests", table: userInterest },
    { category: "languageProfiles", table: languageProfile },
  ] as const;
  return tables.map(({ category, table }) => ({
    category,
    async count(userIds, q = db) {
      if (userIds.length === 0) {
        return 0;
      }
      const [row] = await q
        .select({ n: count() })
        .from(table)
        .where(inArray(table.userId, userIds));
      return Number(row?.n ?? 0);
    },
    async purge(tx, userIds) {
      if (userIds.length === 0) {
        return 0;
      }
      const deleted = await tx
        .delete(table)
        .where(inArray(table.userId, userIds))
        .returning({ userId: table.userId });
      return deleted.length;
    },
  }));
}

export interface RetentionReport {
  inactiveAccounts: number;
  mode: RetentionMode;
  purgedAccounts: number;
  /** Rows per category that were (enforce) or would be (dry-run) deleted. */
  rows: Record<string, number>;
}

export interface RetentionDeps {
  mode: RetentionMode;
  /** Purgers for personal data other contexts own (composition root). */
  purgers: PersonalDataPurger[];
}

/** One retention pass. Exported for tests; the job calls it nightly. */
export async function runRetention(
  { mode, purgers }: RetentionDeps,
  now: Date
): Promise<RetentionReport> {
  const inactive = await selectInactiveAccounts(now);
  const due = await selectAccountsDueForPurge(now);
  const all = [...identityPurgers(), ...purgers];
  const rows: Record<string, number> = {};

  if (mode === "dry-run") {
    for (const purger of all) {
      // biome-ignore lint/performance/noAwaitInLoops: a handful of nightly count queries; sequential keeps the pool free.
      rows[purger.category] = await purger.count(due);
    }
    console.info("[retention] dry-run (RETENTION_MODE=enforce to act)", {
      wouldSoftDeleteInactiveAccounts: inactive.length,
      wouldPurgeAccounts: due.length,
      wouldPurgeRows: rows,
    });
    return {
      mode,
      inactiveAccounts: inactive.length,
      purgedAccounts: due.length,
      rows,
    };
  }

  for (const userId of inactive) {
    // biome-ignore lint/performance/noAwaitInLoops: one unit of work per account, each recording its own AccountDeleted.
    await softDeleteAccount(userId, now);
  }
  if (due.length > 0) {
    await commitAndEmit(async (tx) => {
      for (const purger of all) {
        // biome-ignore lint/performance/noAwaitInLoops: statements of one transaction run in order.
        rows[purger.category] = await purger.purge(tx, due);
      }
      await tx.update(user).set({ purgedAt: now }).where(inArray(user.id, due));
      return { result: undefined, events: [] };
    });
  }
  console.info("[retention] enforced", {
    softDeletedInactiveAccounts: inactive.length,
    purgedAccounts: due.length,
    purgedRows: rows,
  });
  return {
    mode,
    inactiveAccounts: inactive.length,
    purgedAccounts: due.length,
    rows,
  };
}

export function createRetentionJobHandlers(
  deps: RetentionDeps
): Pick<JobHandlers, "identity.retention"> {
  return {
    async "identity.retention"(_payload, { now }) {
      await runRetention(deps, now);
    },
  };
}
