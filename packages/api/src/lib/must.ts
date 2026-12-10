/**
 * Unwrap a value whose presence is guaranteed by a contract the type system
 * cannot see — e.g. the row returned by `.returning()` on a successful
 * insert/update, or a fixture a test just created. Throws (instead of a
 * silent `!`) if the contract is ever broken.
 */
export function must<T>(value: T | null | undefined, what = "value"): T {
  if (value === null || value === undefined) {
    throw new Error(`Invariant violated: expected ${what} to be present`);
  }
  return value;
}
