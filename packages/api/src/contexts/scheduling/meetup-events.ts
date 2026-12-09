/**
 * Meetup events → outbox. Aggregate events carry UTC instants; the outbox
 * payload also gets display strings in the canonical zone so the push
 * builders can interpolate without timezone work. Shared by the meetup router
 * and the meetup job handlers.
 */
import type { BufferedEvent } from "../../unit-of-work";
import type { DomainEventToEmit } from "./meetup-aggregate";

/**
 * Format a UTC Date as wall-clock parts in the given IANA timezone.
 * Used to enrich domain events with display-friendly date/time strings for
 * push notification builders. Uses Intl (no external dep).
 */
export function wallClockIn(
  date: Date,
  tz: string
): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${map.hour}:${map.minute}`,
  };
}

/** Canonical zone for push notification body strings. */
const NOTIFICATION_ZONE = "Europe/Amsterdam";

/**
 * For events that carry `scheduledAt` (Date), enrich the payload with
 * `date`/`time` strings formatted in the canonical zone so notification
 * builders can keep using string interpolation without timezone work.
 */
function enrichPayload(
  payload: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...payload };
  if (out.scheduledAt instanceof Date) {
    const wc = wallClockIn(out.scheduledAt, NOTIFICATION_ZONE);
    out.date = wc.date;
    out.time = wc.time;
  }
  if (out.newScheduledAt instanceof Date) {
    const wc = wallClockIn(out.newScheduledAt, NOTIFICATION_ZONE);
    out.newDate = wc.date;
    out.newTime = wc.time;
  }
  if (out.originalScheduledAt instanceof Date) {
    const wc = wallClockIn(out.originalScheduledAt, NOTIFICATION_ZONE);
    out.originalDate = wc.date;
    out.originalTime = wc.time;
  }
  return out;
}

/**
 * Map aggregate events to buffered events, applying payload enrichment. The
 * buffer is handed to `commitAndEmit`, which records them in the outbox in
 * the same transaction — so a rolled-back transition records nothing.
 */
export function toBuffered(
  events: DomainEventToEmit[],
  extraPayload: Record<string, unknown> = {}
): BufferedEvent[] {
  return events.map((e) => ({
    name: e.name,
    payload: enrichPayload({ ...e.payload, ...extraPayload }),
  }));
}
