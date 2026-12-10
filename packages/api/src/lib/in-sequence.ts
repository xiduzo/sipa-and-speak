/**
 * Run `fn` over `items` one at a time, each awaited before the next starts —
 * for side effects whose order matters (e.g. delivering outbox rows).
 */
export function inSequence<T>(
  items: readonly T[],
  fn: (item: T) => Promise<void>
): Promise<void> {
  return items.reduce<Promise<void>>(
    (previous, item) => previous.then(() => fn(item)),
    Promise.resolve()
  );
}
