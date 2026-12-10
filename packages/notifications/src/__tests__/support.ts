/**
 * Test helpers: deliver an event to `notificationSubscribers` exactly as the
 * outbox relay would (each matching subscriber, awaited, in order) — no global
 * emitter, no api import.
 */
import type {
  DomainEventMap,
  DomainEventName,
} from "@sip-and-speak/contracts/events";
import { notificationSubscribers } from "../dispatcher";

export async function publish<K extends DomainEventName>(
  event: K,
  payload: DomainEventMap[K]
): Promise<void> {
  const matching = notificationSubscribers.filter(
    (subscriber) => subscriber.event === event
  );
  const eventId = crypto.randomUUID();
  await matching.reduce<Promise<void>>(
    (previous, subscriber) =>
      // `event` pairs each match with this payload; the union can't see it.
      previous.then(() => subscriber.handle(payload as never, { eventId })),
    Promise.resolve()
  );
}

/** Unwrap a value the test just arranged to exist; throws instead of `!`. */
export function must<T>(value: T | null | undefined, what = "value"): T {
  if (value === null || value === undefined) {
    throw new Error(`Invariant violated: expected ${what} to be present`);
  }
  return value;
}
