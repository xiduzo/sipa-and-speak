/**
 * Outbox payloads are stored as jsonb, which turns every `Date` into an ISO
 * string. Event payload types declare `Date` fields, so the relay revives
 * strings in exactly `Date#toJSON` form before handing a payload to a
 * subscriber. Plain date/time strings ("2026-05-10", "14:00") never match.
 */
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u;

export function reviveDates(value: unknown): unknown {
  if (typeof value === "string") {
    return ISO_TIMESTAMP.test(value) ? new Date(value) : value;
  }
  if (Array.isArray(value)) {
    return value.map(reviveDates);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, reviveDates(v)])
    );
  }
  return value;
}
