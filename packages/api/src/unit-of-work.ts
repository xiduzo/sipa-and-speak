import type {
  DomainEventMap,
  DomainEventName,
} from "@sip-and-speak/contracts/events";
import type { Db } from "@sip-and-speak/db";
import { db } from "@sip-and-speak/db";
import { outboxEvent } from "@sip-and-speak/db/schema/platform";
import { sql } from "drizzle-orm";
import { OUTBOX_CHANNEL, outboxRelay } from "./outbox/relay";

/**
 * A domain event captured during a unit of work. Written to the outbox inside
 * the transaction, so it exists iff the state change that produced it
 * committed.
 */
export interface BufferedEvent {
  name: string;
  payload: Record<string, unknown>;
}

/** Build a `BufferedEvent` whose payload is checked against its event name. */
export function domainEvent<K extends DomainEventName>(
  name: K,
  payload: DomainEventMap[K]
): BufferedEvent {
  return { name, payload: { ...payload } };
}

/** The Drizzle transaction handle, derived from the db's own `transaction` type. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * The database or an open transaction. Public query and command functions of a
 * context take one, so a caller can run them inside its own unit of work.
 */
export type Queryable = Db | Tx;

/**
 * Run `work` inside a single DB transaction and record its domain events in the
 * transactional outbox (`outbox_event`) in that same transaction.
 *
 * This is the one seam where the persist-then-publish ritual lives. Callers
 * hand back their result plus the events to publish; the seam guarantees:
 *
 *   - all writes in `work` commit or roll back together (atomicity), and
 *   - the events commit or roll back with them — a committed state change
 *     always has its events, a rolled-back one never does.
 *
 * Delivery is the relay's job (`outbox/relay.ts`), which runs in the worker
 * role. For low latency the transaction also sends `pg_notify(OUTBOX_CHANNEL)`
 * — Postgres delivers it only on commit, and the worker LISTENs and drains at
 * once — and after the commit we `outboxRelay.kick()` a relay running in THIS
 * process (none in the api role, so a no-op there). Subscribers run outside
 * the request, at-least-once, with retries.
 */
export function commitAndEmit<T>(work: UnitOfWork<T>): Promise<T> {
  return commitAndEmitOn(db, work);
}

export type UnitOfWork<T> = (
  tx: Tx
) => Promise<{ result: T; events: BufferedEvent[] }>;

/**
 * `commitAndEmit` against an explicit database. Exists so the real-Postgres
 * test can prove the rollback guarantee without swapping the global `db`.
 */
export async function commitAndEmitOn<T>(
  database: Db,
  work: UnitOfWork<T>
): Promise<T> {
  const { result, hasEvents } = await database.transaction(async (tx) => {
    const { result: value, events } = await work(tx);
    if (events.length > 0) {
      // Postgres `now()` is frozen for the whole transaction, so stamp each
      // event 1 ms apart: the relay orders by `occurred_at` and must keep a
      // unit of work's events in the order they were buffered.
      const base = Date.now();
      await tx.insert(outboxEvent).values(
        events.map((e, i) => ({
          name: e.name,
          payload: e.payload,
          occurredAt: new Date(base + i),
        }))
      );
      await tx.execute(sql`select pg_notify(${OUTBOX_CHANNEL}, '')`);
    }
    return { result: value, hasEvents: events.length > 0 };
  });

  if (hasEvents) {
    outboxRelay.kick();
  }
  return result;
}
