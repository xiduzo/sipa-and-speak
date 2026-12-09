/**
 * Outbox relay: delivers committed domain events to subscribers.
 *
 * `commitAndEmit` writes one `outbox_event` row per event inside the business
 * transaction. The relay claims due rows with a time-boxed LEASE, runs every
 * subscriber that has not yet handled the row (sequentially, awaited), and
 * records the outcome:
 *
 *   - all subscribers succeeded → `processed_at`
 *   - some failed → successes go into `delivered_to`, the row is rescheduled
 *     with exponential backoff, and only the failed subscribers re-run
 *   - `MAX_ATTEMPTS` failures → `dead_at` (dead letter, logged)
 *
 * Delivery is at-least-once: a crash after a subscriber succeeded but before
 * its id was recorded re-runs it once the lease expires. Subscribers must be
 * idempotent or tolerate a repeat.
 *
 * Claiming uses a lease rather than `FOR UPDATE SKIP LOCKED` so the exact same
 * code runs on pg-mem in tests. The outer `WHERE` re-checks the claim
 * condition, so two concurrent drains never both take the same row.
 */
import type { Db } from "@sip-and-speak/db";
import { outboxEvent } from "@sip-and-speak/db/schema/platform";
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
} from "drizzle-orm";
import { inSequence } from "../lib/in-sequence";
import type { EventBus } from "./bus";
import { reviveDates } from "./payload";

/**
 * Postgres NOTIFY channel `commitAndEmit` signals on commit. The worker role
 * LISTENs on it and drains at once; the 1 s poll stays as the fallback.
 */
export const OUTBOX_CHANNEL = "outbox_event";

/** Failed deliveries after which a row is parked as dead. */
export const MAX_ATTEMPTS = 8;
const MAX_BACKOFF_MS = 10 * 60 * 1000;

/**
 * Delay before the next attempt after `attempts` failures: 2^attempts seconds,
 * capped at 10 minutes.
 */
export function backoffMs(attempts: number): number {
  return Math.min(2 ** attempts * 1000, MAX_BACKOFF_MS);
}

export interface DrainOptions {
  batchSize?: number;
  bus: EventBus;
  db: Db;
  leaseSeconds?: number;
  now?: Date;
}

export interface DrainResult {
  claimed: number;
  dead: number;
  failed: number;
  processed: number;
}

type OutboxRow = typeof outboxEvent.$inferSelect;

/** Rows that are due, not finished, and not under a live lease. */
function claimable(now: Date) {
  return and(
    isNull(outboxEvent.processedAt),
    isNull(outboxEvent.deadAt),
    or(isNull(outboxEvent.lockedUntil), lt(outboxEvent.lockedUntil, now))
  );
}

async function claim(
  db: Db,
  now: Date,
  batchSize: number,
  leaseSeconds: number
): Promise<OutboxRow[]> {
  const due = db
    .select({ id: outboxEvent.id })
    .from(outboxEvent)
    .where(and(claimable(now), lte(outboxEvent.availableAt, now)))
    .orderBy(asc(outboxEvent.occurredAt))
    .limit(batchSize);

  const claimedIds = await db
    .update(outboxEvent)
    .set({ lockedUntil: new Date(now.getTime() + leaseSeconds * 1000) })
    .where(and(inArray(outboxEvent.id, due), claimable(now)))
    .returning({ id: outboxEvent.id });

  if (claimedIds.length === 0) {
    return [];
  }
  return db
    .select()
    .from(outboxEvent)
    .where(
      inArray(
        outboxEvent.id,
        claimedIds.map((r) => r.id)
      )
    )
    .orderBy(asc(outboxEvent.occurredAt));
}

type Outcome = "processed" | "failed" | "dead";

async function deliver(
  db: Db,
  bus: EventBus,
  row: OutboxRow,
  now: Date
): Promise<Outcome> {
  const delivered = [...row.deliveredTo];
  const errors: string[] = [];
  const payload = reviveDates(row.payload);

  const pending = bus
    .subscribersFor(row.name)
    .filter((subscriber) => !delivered.includes(subscriber.id));
  await inSequence(pending, async (subscriber) => {
    try {
      // The bus pairs `subscriber.event` with `row.name`, so the payload is the
      // subscriber's own event type; the union cannot express that statically.
      await subscriber.handle(payload as never, { eventId: row.id });
      delivered.push(subscriber.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${subscriber.id}: ${message}`);
    }
  });

  if (errors.length === 0) {
    await db
      .update(outboxEvent)
      .set({ deliveredTo: delivered, processedAt: now, lockedUntil: null })
      .where(eq(outboxEvent.id, row.id));
    return "processed";
  }

  const attempts = row.attempts + 1;
  const isDead = attempts >= MAX_ATTEMPTS;
  const lastError = errors.join("; ");
  await db
    .update(outboxEvent)
    .set({
      deliveredTo: delivered,
      attempts,
      lastError,
      lockedUntil: null,
      availableAt: new Date(now.getTime() + backoffMs(attempts)),
      deadAt: isDead ? now : null,
    })
    .where(eq(outboxEvent.id, row.id));

  if (isDead) {
    console.error("[outbox] dead", {
      eventId: row.id,
      name: row.name,
      attempts,
      lastError,
    });
    return "dead";
  }
  console.warn("[outbox] delivery failed, will retry", {
    eventId: row.id,
    name: row.name,
    attempts,
    lastError,
  });
  return "failed";
}

/** Claim one batch of due events and deliver each to its subscribers. */
export async function drainOnce({
  db,
  bus,
  batchSize = 50,
  leaseSeconds = 30,
  now = new Date(),
}: DrainOptions): Promise<DrainResult> {
  const rows = await claim(db, now, batchSize, leaseSeconds);
  const result: DrainResult = {
    claimed: rows.length,
    processed: 0,
    failed: 0,
    dead: 0,
  };
  await inSequence(rows, async (row) => {
    const outcome = await deliver(db, bus, row, now);
    result[outcome] += 1;
  });
  return result;
}

export interface RelayHandle {
  /** Ask for a drain as soon as possible (non-blocking). */
  kick: () => void;
  /** Stop polling and wait for an in-flight drain to finish. */
  stop: () => Promise<void>;
}

export interface StartRelayOptions {
  batchSize?: number;
  bus: EventBus;
  db: Db;
  intervalMs?: number;
  leaseSeconds?: number;
}

let activeRelay: RelayHandle | null = null;

/**
 * Poll the outbox every `intervalMs` and on every `kick()`. Drains never
 * overlap: a kick during a drain schedules exactly one follow-up drain, and a
 * full batch drains again immediately.
 *
 * Runs in the worker role only (apps/server/src/worker.ts), which also kicks
 * it on every `OUTBOX_CHANNEL` notification.
 */
export function startRelay({
  db,
  bus,
  intervalMs = 1000,
  batchSize = 50,
  leaseSeconds = 30,
}: StartRelayOptions): RelayHandle {
  let current: Promise<void> | null = null;
  let kicked = false;
  let stopped = false;

  async function loop(): Promise<void> {
    kicked = false;
    let fullBatch = false;
    try {
      const { claimed } = await drainOnce({ db, bus, batchSize, leaseSeconds });
      fullBatch = claimed === batchSize;
    } catch (err) {
      console.error("[outbox] drain failed", err);
    }
    // A kick that arrived mid-drain is honoured even while stopping, so a
    // commit right before shutdown is still delivered by this process.
    if (kicked || (fullBatch && !stopped)) {
      await loop();
    }
  }

  function kick(): void {
    if (stopped) {
      return;
    }
    if (current) {
      kicked = true;
      return;
    }
    current = loop().finally(() => {
      current = null;
    });
  }

  const timer = setInterval(kick, intervalMs);

  const handle: RelayHandle = {
    kick,
    async stop() {
      stopped = true;
      clearInterval(timer);
      if (activeRelay === handle) {
        activeRelay = null;
      }
      await current;
    },
  };
  activeRelay = handle;
  kick();
  return handle;
}

/**
 * Process-wide nudge used by `commitAndEmit` after a commit. A no-op when no
 * relay runs in this process (tests, the api role) — the rows are durable, and
 * the worker learns of them through NOTIFY or its next poll.
 */
export const outboxRelay = {
  kick(): void {
    activeRelay?.kick();
  },
};

/** Processed rows older than this are deleted by `outbox.housekeeping`. */
export const OUTBOX_RETENTION_DAYS = 30;

/**
 * Delete processed outbox rows older than `OUTBOX_RETENTION_DAYS`. Dead rows
 * (`dead_at`) and pending rows are kept. Returns the number of rows deleted.
 */
export async function purgeProcessedOutbox(
  database: Db,
  now: Date = new Date()
): Promise<number> {
  const cutoff = new Date(now.getTime() - OUTBOX_RETENTION_DAYS * 86_400_000);
  const deleted = await database
    .delete(outboxEvent)
    .where(
      and(
        isNotNull(outboxEvent.processedAt),
        lt(outboxEvent.processedAt, cutoff)
      )
    )
    .returning({ id: outboxEvent.id });
  return deleted.length;
}
