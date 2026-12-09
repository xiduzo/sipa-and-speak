/**
 * Subscriber registry for the outbox relay.
 *
 * Subscribers are plain data (`Subscriber` from @sip-and-speak/contracts) so a
 * package can contribute reactions without importing api or registering side
 * effects at import time. apps/server composes the full list and hands it to
 * `startRelay`.
 */
import type {
  AnySubscriber,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";

export type {
  AnySubscriber,
  Subscriber,
  SubscriberContext,
  SubscriberMap,
} from "@sip-and-speak/contracts/events";

export interface EventBus {
  /** Subscribers of `name`, in registration order. */
  subscribersFor: (name: string) => readonly AnySubscriber[];
}

/**
 * Index `subscribers` by event name. Throws on a duplicate subscriber id: the
 * id is the delivery-tracking key in `outbox_event.delivered_to`, so two
 * subscribers sharing one would silently skip each other.
 */
export function createEventBus(subscribers: SubscriberMap): EventBus {
  const seen = new Set<string>();
  const byEvent = new Map<string, AnySubscriber[]>();
  for (const subscriber of subscribers) {
    if (seen.has(subscriber.id)) {
      throw new Error(`[outbox] duplicate subscriber id "${subscriber.id}"`);
    }
    seen.add(subscriber.id);
    const list = byEvent.get(subscriber.event) ?? [];
    list.push(subscriber);
    byEvent.set(subscriber.event, list);
  }
  return {
    subscribersFor: (name) => byEvent.get(name) ?? [],
  };
}
