import type { Db } from "@sip-and-speak/db";
import { userDeviceToken } from "@sip-and-speak/db/schema/identity";
import { inArray } from "drizzle-orm";
import type { DeliveryMessage, DeliveryTicket } from "./delivery";
import { DeliveryError, getDelivery } from "./delivery";
import { SentLedger } from "./sent-ledger";

export interface Recipe {
  body: string;
  category?: string;
  data?: Record<string, unknown>;
  recipientId: string;
  title: string;
}

export interface TokenRow {
  id: string;
  token: string;
}

// ── Pure transforms ────────────────────────────────────────────────────────────

/**
 * Flattens recipes against their recipients' device tokens into the list of
 * delivery messages to send, alongside the token id backing each message
 * (positionally aligned with the returned messages, so delivery tickets can be
 * mapped back to the token that produced them).
 */
export function toDeliveryMessages(
  recipes: Recipe[],
  tokensByRecipient: Map<string, TokenRow[]>
): { messages: DeliveryMessage[]; tokenIds: string[] } {
  const messages: DeliveryMessage[] = [];
  const tokenIds: string[] = [];
  for (const recipe of recipes) {
    for (const t of tokensByRecipient.get(recipe.recipientId) ?? []) {
      messages.push({
        to: t.token,
        title: recipe.title,
        body: recipe.body,
        data: recipe.data,
        categoryIdentifier: recipe.category,
      });
      tokenIds.push(t.id);
    }
  }
  return { messages, tokenIds };
}

/**
 * Given delivery tickets (positionally aligned with `tokenIds`), returns the ids
 * of tokens Expo reported as `DeviceNotRegistered` so they can be pruned.
 */
export function staleTokenIds(
  tickets: DeliveryTicket[],
  tokenIds: string[]
): string[] {
  const stale: string[] = [];
  for (let i = 0; i < tickets.length; i += 1) {
    const ticket = tickets[i];
    if (
      ticket?.status === "error" &&
      ticket.details?.error === "DeviceNotRegistered"
    ) {
      const id = tokenIds[i];
      if (id) {
        stale.push(id);
      }
    }
  }
  return stale;
}

// ── TokenStore seam ─────────────────────────────────────────────────────────────

export interface TokenStore {
  load: (recipientIds: string[]) => Promise<Map<string, TokenRow[]>>;
  removeStale: (tokenIds: string[]) => Promise<void>;
}

/**
 * DB-backed token store. The composition root (apps/server compose.ts) builds
 * it with the process's db client and installs it with `setTokenStore`;
 * nothing here touches the database or env at import time.
 */
export class DbTokenStore implements TokenStore {
  private readonly db: Db;

  constructor(database: Db) {
    this.db = database;
  }

  async load(recipientIds: string[]): Promise<Map<string, TokenRow[]>> {
    const map = new Map<string, TokenRow[]>();
    if (recipientIds.length === 0) {
      return map;
    }
    const rows = await this.db
      .select({
        id: userDeviceToken.id,
        token: userDeviceToken.token,
        userId: userDeviceToken.userId,
      })
      .from(userDeviceToken)
      .where(inArray(userDeviceToken.userId, recipientIds));
    for (const uid of recipientIds) {
      map.set(uid, []);
    }
    for (const row of rows) {
      map.get(row.userId)?.push({ id: row.id, token: row.token });
    }
    return map;
  }

  async removeStale(tokenIds: string[]): Promise<void> {
    if (tokenIds.length === 0) {
      return;
    }
    await this.db
      .delete(userDeviceToken)
      .where(inArray(userDeviceToken.id, tokenIds));
  }
}

let currentTokenStore: TokenStore | undefined;

export function getTokenStore(): TokenStore {
  if (!currentTokenStore) {
    throw new Error(
      "[push] no token store: the composition root must call setTokenStore(new DbTokenStore(db))"
    );
  }
  return currentTokenStore;
}

export function setTokenStore(store: TokenStore): void {
  currentTokenStore = store;
}

// ── Retry dedupe ──────────────────────────────────────────────────────────────

const sentLedger = new SentLedger();

/** Test seam: forget every remembered send. */
export function resetSentLedger(): void {
  sentLedger.clear();
}

// ── Orchestrator ────────────────────────────────────────────────────────────────

export interface DispatchOptions {
  /** The outbox event being delivered; enables retry dedupe (`SentLedger`). */
  eventId?: string;
}

/**
 * Send `recipes` to every device of every recipient.
 *
 * Failure semantics (the outbox relay retries a subscriber that throws):
 *   - transient transport failure (network error, Expo 5xx or 429) → THROWS,
 *     after recording what already went out, so the retry skips it;
 *   - any other transport failure (e.g. a 400) → logged, not retried;
 *   - per-ticket `DeviceNotRegistered` → the token is pruned, no throw;
 *   - other per-ticket errors → logged.
 */
export async function dispatch(
  recipes: Recipe[],
  options: DispatchOptions = {}
): Promise<void> {
  if (recipes.length === 0) {
    return;
  }
  const recipientIds = [...new Set(recipes.map((r) => r.recipientId))];
  const store = getTokenStore();
  const tokensByRecipient = await store.load(recipientIds);

  const all = toDeliveryMessages(recipes, tokensByRecipient);
  const untargeted = recipientIds.filter(
    (id) => (tokensByRecipient.get(id) ?? []).length === 0
  );
  if (untargeted.length > 0) {
    console.info("[push] no device token for recipients", untargeted);
  }

  // A message's identity across retries: its token plus its position among
  // that token's messages (one event can address a token more than once).
  const seen = new Map<string, number>();
  const keys = all.tokenIds.map((tokenId) => {
    const n = seen.get(tokenId) ?? 0;
    seen.set(tokenId, n + 1);
    return `${tokenId}#${n}`;
  });
  const now = Date.now();
  const already = options.eventId
    ? sentLedger.sentKeys(options.eventId, now)
    : new Set<string>();
  const pending = all.messages
    .map((message, i) => ({
      message,
      tokenId: all.tokenIds[i] ?? "",
      key: keys[i] ?? "",
    }))
    .filter((m) => !already.has(m.key));
  if (pending.length === 0) {
    return;
  }

  const settle = async (tickets: DeliveryTicket[]): Promise<void> => {
    const accepted = pending.slice(0, tickets.length);
    if (options.eventId) {
      sentLedger.record(
        options.eventId,
        accepted.map((m) => m.key),
        now
      );
    }
    const stale = staleTokenIds(
      tickets,
      accepted.map((m) => m.tokenId)
    );
    if (stale.length > 0) {
      await store.removeStale(stale);
    }
  };

  try {
    const tickets = await getDelivery().send(pending.map((m) => m.message));
    console.info("[push] sent", {
      messages: pending.length,
      errors: tickets
        .filter((t) => t.status === "error")
        .map((t) => t.details?.error ?? t.message),
    });
    await settle(tickets);
  } catch (err) {
    if (err instanceof DeliveryError) {
      await settle(err.tickets);
      if (err.transient) {
        console.warn("[push] transient delivery failure, will retry", {
          eventId: options.eventId,
          sentBeforeFailure: err.tickets.length,
          error: err.message,
        });
        throw err;
      }
    }
    console.error("[push] delivery failed", err);
  }
}
