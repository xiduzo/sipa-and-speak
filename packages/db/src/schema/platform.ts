import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Transactional outbox. `commitAndEmit` (packages/api/src/unit-of-work.ts)
 * inserts one row per domain event in the SAME transaction as the state change
 * that produced it, so an event exists iff its state change committed. The
 * relay (packages/api/src/outbox/relay.ts) claims rows with a short lease and
 * delivers them at-least-once to every subscriber.
 *
 * - `delivered_to` lists the subscriber ids that already handled the row, so a
 *   retry re-runs only the subscribers that failed.
 * - `processed_at` is set once every subscriber succeeded.
 * - `available_at` schedules the next attempt (exponential backoff).
 * - `locked_until` is the claim lease; an expired lease is claimable again.
 * - `dead_at` parks a row that exhausted its attempts (dead letter).
 */
export const outboxEvent = pgTable(
  "outbox_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    payload: jsonb("payload").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    availableAt: timestamp("available_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    attempts: integer("attempts").default(0).notNull(),
    deliveredTo: text("delivered_to").array().default([]).notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    lastError: text("last_error"),
    deadAt: timestamp("dead_at", { withTimezone: true }),
  },
  (table) => [
    index("outbox_event_pending_idx").on(table.processedAt, table.availableAt),
  ]
);
