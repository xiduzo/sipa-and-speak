/** A pending match request expires after MATCH_REQUEST_EXPIRY_DAYS (Move 4). */
import "../../../__test-support__/harness";

import { beforeEach, describe, expect, it } from "bun:test";
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { matchRequest } from "@sip-and-speak/db/schema/matching";
import { eq } from "drizzle-orm";
import { captureEvents, resetDb } from "../../../__test-support__/harness";
import { InMemoryJobQueue } from "../../../jobs/in-memory";
import { must } from "../../../lib/must";
import { MatchRequest } from "../match-request-aggregate";
import {
  createMatchRequestJobSubscribers,
  MATCH_REQUEST_EXPIRY_DAYS,
  matchingJobHandlers,
} from "../match-request-jobs";

const DAY = 24 * 60 * 60 * 1000;
const expire = matchingJobHandlers["matching.expireRequest"];
const ctx = { jobId: "job-1", now: new Date() };

describe("MatchRequest.expire", () => {
  const base = { id: "mr", requesterId: "a", receiverId: "b" };
  it("expires only a pending request", () => {
    const now = new Date();
    expect(
      MatchRequest.expire({ ...base, status: "pending" }, { now })?.state.status
    ).toBe("expired");
    for (const status of [
      "accepted",
      "declined",
      "voided",
      "expired",
    ] as const) {
      expect(MatchRequest.expire({ ...base, status }, { now })).toBeNull();
    }
  });
});

describe("matching.expireRequest", () => {
  let id: string;

  beforeEach(async () => {
    resetDb();
    await db.insert(user).values([
      { id: "req", name: "Req", email: "req@example.com" },
      { id: "rec", name: "Rec", email: "rec@example.com" },
    ]);
    const [row] = await db
      .insert(matchRequest)
      .values({ requesterId: "req", receiverId: "rec" })
      .returning();
    ({ id } = must(row));
  });

  const status = async () =>
    must(
      await db.query.matchRequest.findFirst({ where: eq(matchRequest.id, id) })
    ).status;

  it("MatchRequestSent schedules the expiry 14 days out, once", async () => {
    const jobs = new InMemoryJobQueue();
    const [subscriber] = createMatchRequestJobSubscribers(jobs);
    const sentAt = new Date("2030-01-01T10:00:00Z");
    const event = {
      matchRequestId: id,
      requesterId: "req",
      receiverId: "rec",
      requesterName: "Req",
      offeredLanguage: null,
      targetedLanguage: null,
      sentAt,
    };
    await subscriber.handle(event, { eventId: "e1" });
    await subscriber.handle(event, { eventId: "e1" });
    expect(jobs.sent).toHaveLength(1);
    expect(jobs.sent[0]?.startAfter?.getTime()).toBe(
      sentAt.getTime() + MATCH_REQUEST_EXPIRY_DAYS * DAY
    );
  });

  it("expires a pending request and records MatchRequestExpired", async () => {
    const capture = captureEvents();
    await expire({ matchRequestId: id }, ctx);
    await expire({ matchRequestId: id }, ctx);
    expect(await status()).toBe("expired");
    expect(capture.events.map((e) => e.name)).toEqual(["MatchRequestExpired"]);
    expect(capture.events[0]?.payload).toMatchObject({
      matchRequestId: id,
      requesterId: "req",
    });
  });

  it("leaves an answered request alone", async () => {
    await db
      .update(matchRequest)
      .set({ status: "accepted" })
      .where(eq(matchRequest.id, id));
    const capture = captureEvents();
    await expire({ matchRequestId: id }, ctx);
    expect(await status()).toBe("accepted");
    expect(capture.events).toHaveLength(0);
  });

  it("does nothing for a withdrawn (deleted) request", async () => {
    await db.delete(matchRequest).where(eq(matchRequest.id, id));
    await expect(expire({ matchRequestId: id }, ctx)).resolves.toBeUndefined();
  });
});
