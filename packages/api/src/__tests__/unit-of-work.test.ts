/**
 * Integration tests for the commitAndEmit unit-of-work seam. Uses the pg-mem
 * harness to prove that:
 *   1. buffered events are recorded in the outbox with the writes, in order, and
 *   2. a failed unit of work records no events.
 * The rollback of the writes themselves is proven against real Postgres in
 * outbox/__tests__/commit-and-emit.pg.test.ts (pg-mem does not emulate it).
 */
import "../__test-support__/harness";

import { beforeEach, describe, expect, it } from "bun:test";

import { db } from "@sip-and-speak/db";
import { venue } from "@sip-and-speak/db/schema/scheduling";
import { captureEvents, resetDb } from "../__test-support__/harness";
import { must } from "../lib/must";
import { commitAndEmit } from "../unit-of-work";

describe("commitAndEmit", () => {
  beforeEach(() => {
    resetDb();
  });

  it("commits the writes and records the buffered events in the outbox", async () => {
    const cap = captureEvents();
    const id = await commitAndEmit(async (tx) => {
      const [row] = await tx
        .insert(venue)
        .values({
          name: "Seam Cafe",
          latitude: 51.4,
          longitude: 5.45,
          isActive: true,
        })
        .returning();
      return {
        result: must(row).id,
        events: [
          {
            name: "MeetupProposed",
            payload: { meetupId: must(row).id, proposerId: "x" },
          },
        ],
      };
    });
    cap.stop();

    const rows = await db.select().from(venue);
    expect(rows).toHaveLength(1);
    expect(must(rows[0]).id).toBe(id);
    expect(cap.events).toHaveLength(1);
    expect(must(cap.events[0]).name).toBe("MeetupProposed");
    expect((must(cap.events[0]).payload as { meetupId: string }).meetupId).toBe(
      id
    );
  });

  it("records each buffered event in order", async () => {
    const cap = captureEvents();
    await commitAndEmit(async () => ({
      result: undefined,
      events: [
        { name: "MatchRequestSent", payload: { n: 1 } },
        { name: "MatchRequestAccepted", payload: { n: 2 } },
      ],
    }));
    cap.stop();

    expect(cap.events.map((e) => e.name)).toEqual([
      "MatchRequestSent",
      "MatchRequestAccepted",
    ]);
  });

  it("records nothing when the work throws", async () => {
    // If `work` throws, the outbox insert is never reached — so a failed
    // transition can never leak a domain event. (Whether the *writes* roll back
    // is a Postgres guarantee; pg-mem does not emulate ROLLBACK — see the .pg
    // test.)
    const cap = captureEvents();
    await expect(
      commitAndEmit(async (tx) => {
        await tx.insert(venue).values({
          name: "Doomed Cafe",
          latitude: 1,
          longitude: 2,
          isActive: true,
        });
        // Throw before returning any events — nothing may reach the outbox.
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
    cap.stop();

    expect(cap.events).toHaveLength(0);
  });
});
