import type { DeliveryMessage, DeliveryTicket } from "./delivery";
import { getDelivery } from "./delivery";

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

async function loadDbDeps() {
  const [{ eq }, { db }, { userDeviceToken }] = await Promise.all([
    import("drizzle-orm"),
    import("@sip-and-speak/db"),
    import("@sip-and-speak/db/schema/identity"),
  ]);
  return { eq, db, userDeviceToken };
}
type DbDeps = Awaited<ReturnType<typeof loadDbDeps>>;

/**
 * Default DB-backed token store. The `@sip-and-speak/db` (and drizzle) imports
 * are deferred to call time so that merely importing this module does not pull
 * in the env-validated DB client — letting tests inject a fake store without
 * mocking `@sip-and-speak/db`.
 */
export class DbTokenStore implements TokenStore {
  private depsPromise: Promise<DbDeps> | undefined;

  /** Lazily load (once) the DB modules this store needs. */
  private deps(): Promise<DbDeps> {
    if (!this.depsPromise) {
      this.depsPromise = loadDbDeps();
    }
    return this.depsPromise;
  }

  async load(recipientIds: string[]): Promise<Map<string, TokenRow[]>> {
    const map = new Map<string, TokenRow[]>();
    if (recipientIds.length === 0) {
      return map;
    }
    const { eq, db, userDeviceToken } = await this.deps();
    const results = await Promise.all(
      recipientIds.map(async (uid) => {
        const rows = await db
          .select({ id: userDeviceToken.id, token: userDeviceToken.token })
          .from(userDeviceToken)
          .where(eq(userDeviceToken.userId, uid));
        return [uid, rows] as const;
      })
    );
    for (const [uid, rows] of results) {
      map.set(uid, rows);
    }
    return map;
  }

  async removeStale(tokenIds: string[]): Promise<void> {
    if (tokenIds.length === 0) {
      return;
    }
    const { eq, db, userDeviceToken } = await this.deps();
    await Promise.all(
      tokenIds.map((id) =>
        db.delete(userDeviceToken).where(eq(userDeviceToken.id, id))
      )
    );
  }
}

let currentTokenStore: TokenStore | undefined;

export function getTokenStore(): TokenStore {
  if (!currentTokenStore) {
    currentTokenStore = new DbTokenStore();
  }
  return currentTokenStore;
}

export function setTokenStore(store: TokenStore): void {
  currentTokenStore = store;
}

// ── Orchestrator ────────────────────────────────────────────────────────────────

export async function dispatch(recipes: Recipe[]): Promise<void> {
  if (recipes.length === 0) {
    return;
  }
  const recipientIds = [...new Set(recipes.map((r) => r.recipientId))];
  const tokensByRecipient = await getTokenStore().load(recipientIds);

  const { messages, tokenIds } = toDeliveryMessages(recipes, tokensByRecipient);
  const untargeted = recipientIds.filter(
    (id) => (tokensByRecipient.get(id) ?? []).length === 0
  );
  if (untargeted.length > 0) {
    console.info("[push] no device token for recipients", untargeted);
  }
  if (messages.length === 0) {
    return;
  }

  try {
    const tickets = await getDelivery().send(messages);
    console.info("[push] sent", {
      messages: messages.length,
      errors: tickets
        .filter((t) => t.status === "error")
        .map((t) => t.details?.error ?? t.message),
    });
    const stale = staleTokenIds(tickets, tokenIds);
    if (stale.length > 0) {
      await getTokenStore().removeStale(stale);
    }
  } catch (err) {
    console.error("[push] delivery failed", err);
  }
}
