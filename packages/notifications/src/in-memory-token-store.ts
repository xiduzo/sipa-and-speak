import type { TokenRow, TokenStore } from "./recipe";

/**
 * In-memory token store for tests. Mirrors `InMemoryDelivery`: seed tokens with
 * `set()`, inspect pruned ids via `removed`, and `reset()` between tests.
 */
export class InMemoryTokenStore implements TokenStore {
  private readonly tokens = new Map<string, TokenRow[]>();
  readonly removed: string[] = [];

  set(recipientId: string, tokens: TokenRow[]): void {
    this.tokens.set(recipientId, tokens);
  }

  load(recipientIds: string[]): Promise<Map<string, TokenRow[]>> {
    const map = new Map<string, TokenRow[]>();
    for (const id of recipientIds) {
      map.set(id, this.tokens.get(id) ?? []);
    }
    return Promise.resolve(map);
  }

  removeStale(tokenIds: string[]): Promise<void> {
    this.removed.push(...tokenIds);
    return Promise.resolve();
  }

  reset(): void {
    this.tokens.clear();
    this.removed.length = 0;
  }
}
