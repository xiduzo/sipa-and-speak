import { EventEmitter } from "node:events";
import type { DomainEventMap } from "@sip-and-speak/contracts/events";

// The payload types live in @sip-and-speak/contracts so clients and other
// packages can name them without importing api. Re-exported for existing
// importers of "@sip-and-speak/api/domain-events".
export type * from "@sip-and-speak/contracts/events";

class TypedEventEmitter extends EventEmitter {
  emit<K extends keyof DomainEventMap>(
    event: K,
    ...args: DomainEventMap[K]
  ): boolean {
    return super.emit(event as string, ...args);
  }
  on<K extends keyof DomainEventMap>(
    event: K,
    listener: (...args: DomainEventMap[K]) => void
  ): this {
    return super.on(event as string, listener);
  }
  off<K extends keyof DomainEventMap>(
    event: K,
    listener: (...args: DomainEventMap[K]) => void
  ): this {
    return super.off(event as string, listener);
  }
  removeAllListeners(event?: keyof DomainEventMap): this {
    return super.removeAllListeners(event as string | undefined);
  }
}

export const domainEvents = new TypedEventEmitter();
