/**
 * Retention purge port (SPEC "Data Retention & Privacy"). Identity owns the
 * retention job, but personal data also lives in tables other contexts own
 * (messages, comments). Each owner exports a `PersonalDataPurger` for its own
 * tables; the composition root hands them to Identity's retention job, which
 * runs every purge in one transaction (one fact: "this account was purged").
 */
import type { Queryable, Tx } from "../unit-of-work";

export interface PersonalDataPurger {
  /** Log label, e.g. "messages". */
  category: string;
  /** Rows that `purge` would delete for these users. */
  count: (userIds: string[], q?: Queryable) => Promise<number>;
  /** Delete those rows inside the caller's transaction; returns the count. */
  purge: (tx: Tx, userIds: string[]) => Promise<number>;
}
