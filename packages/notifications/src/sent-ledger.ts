const SENT_LEDGER_TTL_MS = 60 * 60 * 1000;
const SENT_LEDGER_MAX_EVENTS = 5000;

/**
 * Remembers, per outbox event, which messages already reached Expo, so a relay
 * retry after a transient failure re-sends only the rest. In-memory: it holds
 * within one worker process (there is exactly one worker replica). Across a
 * worker restart, delivery is at-least-once and a push can repeat.
 */
export class SentLedger {
  private readonly entries = new Map<
    string,
    { at: number; keys: Set<string> }
  >();

  sentKeys(eventId: string, now: number): Set<string> {
    const entry = this.entries.get(eventId);
    if (!entry || now - entry.at > SENT_LEDGER_TTL_MS) {
      return new Set();
    }
    return entry.keys;
  }

  record(eventId: string, keys: string[], now: number): void {
    if (keys.length === 0) {
      return;
    }
    const entry = this.entries.get(eventId) ?? { at: now, keys: new Set() };
    for (const key of keys) {
      entry.keys.add(key);
    }
    this.entries.set(eventId, entry);
    this.evict(now);
  }

  private evict(now: number): void {
    for (const [id, entry] of this.entries) {
      if (
        now - entry.at > SENT_LEDGER_TTL_MS ||
        this.entries.size > SENT_LEDGER_MAX_EVENTS
      ) {
        this.entries.delete(id);
      }
    }
  }

  clear(): void {
    this.entries.clear();
  }
}
