/**
 * Exhaustiveness guard for `switch` statements over union types. The `never`
 * parameter makes TypeScript fail the build when a case is missing; at runtime
 * it is only reached if a value violates its declared type.
 */
export function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`);
}
