/**
 * Integration tests for the Meetup router. Uses the in-memory pg-mem harness
 * to drive the real tRPC caller end-to-end: input → router → aggregate → DB →
 * emitted domain events.
 */
import "../../../__test-support__/harness";

import { beforeEach, describe, expect, it } from "bun:test";
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { matchRequest, studentMatch } from "@sip-and-speak/db/schema/matching";
import { meetup, venue } from "@sip-and-speak/db/schema/scheduling";
import { eq } from "drizzle-orm";
import {
  buildSessionContext,
  captureEvents,
  resetDb,
} from "../../../__test-support__/harness";
import { appRouter } from "../../../routers";

const FUTURE_AT = new Date("2099-09-01T18:00:00Z");
const FUTURE_AT_ALT = new Date("2099-09-01T19:30:00Z");
const FUTURE_AT_LATER = new Date("2099-09-15T18:00:00Z");

async function seedMatchedPair(): Promise<{
  a: string;
  b: string;
  venueId: string;
}> {
  const a = "u-A";
  const b = "u-B";
  await db.insert(user).values([
    {
      id: a,
      name: "A",
      email: "a@example.com",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: b,
      name: "B",
      email: "b@example.com",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);
  const [req] = await db
    .insert(matchRequest)
    .values({ requesterId: a, receiverId: b, status: "accepted" })
    .returning();
  await db.insert(studentMatch).values({
    studentAId: a,
    studentBId: b,
    matchRequestId: req!.id,
    status: "matched",
  });
  const [v] = await db
    .insert(venue)
    .values({
      name: "Cafe Test",
      latitude: 51.4,
      longitude: 5.45,
      isActive: true,
    })
    .returning();
  return { a, b, venueId: v!.id };
}

describe("meetup integration — propose", () => {
  beforeEach(() => {
    resetDb();
  });

  it("happy path: persists pending row, returns it, emits MeetupProposed", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const capture = captureEvents();

    const caller = appRouter.createCaller(buildSessionContext(a));
    const created = await caller.meetup.propose({
      partnerId: b,
      venueId,
      scheduledAt: FUTURE_AT.toISOString(),
    });

    capture.stop();

    expect(created!.status).toBe("pending");
    expect(created!.proposerId).toBe(a);
    expect(created!.receiverId).toBe(b);
    expect(created!.round).toBe(1);

    const rows = await db
      .select()
      .from(meetup)
      .where(eq(meetup.id, created!.id));
    expect(rows).toHaveLength(1);

    const proposed = capture.events.filter((e) => e.name === "MeetupProposed");
    expect(proposed).toHaveLength(1);
    const payload = proposed[0]!.payload as {
      meetupId: string;
      proposerId: string;
    };
    expect(payload.meetupId).toBe(created!.id);
    expect(payload.proposerId).toBe(a);
  });

  it("rejects self-proposal at the tRPC boundary", async () => {
    const { a } = await seedMatchedPair();
    const caller = appRouter.createCaller(buildSessionContext(a));
    await expect(
      caller.meetup.propose({
        partnerId: a,
        venueId: "any",
        scheduledAt: FUTURE_AT.toISOString(),
      })
    ).rejects.toThrow(/yourself/u);
  });

  it("rejects propose when no match record exists", async () => {
    await db.insert(user).values([
      {
        id: "u-X",
        name: "X",
        email: "x@example.com",
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "u-Y",
        name: "Y",
        email: "y@example.com",
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    const [v] = await db
      .insert(venue)
      .values({ name: "Cafe X", latitude: 51, longitude: 5, isActive: true })
      .returning();
    const caller = appRouter.createCaller(buildSessionContext("u-X"));
    await expect(
      caller.meetup.propose({
        partnerId: "u-Y",
        venueId: v!.id,
        scheduledAt: FUTURE_AT.toISOString(),
      })
    ).rejects.toThrow(/matched partner/u);
  });
});

describe("meetup integration — accept/decline lifecycle", () => {
  beforeEach(() => {
    resetDb();
  });

  it("acceptProposal transitions pending → confirmed and emits MeetupConfirmed", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const proposeCaller = appRouter.createCaller(buildSessionContext(a));
    const created = await proposeCaller.meetup.propose({
      partnerId: b,
      venueId,
      scheduledAt: FUTURE_AT.toISOString(),
    });

    const capture = captureEvents();
    const receiverCaller = appRouter.createCaller(buildSessionContext(b));
    const updated = await receiverCaller.meetup.acceptProposal({
      meetupId: created!.id,
    });
    capture.stop();

    expect(updated!.status).toBe("confirmed");
    expect(capture.events.map((e) => e.name)).toContain("MeetupConfirmed");
  });

  it("declineProposal transitions pending → declined and emits MeetupDeclined", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const created = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });

    const capture = captureEvents();
    const updated = await appRouter
      .createCaller(buildSessionContext(b))
      .meetup.declineProposal({ meetupId: created!.id });
    capture.stop();

    expect(updated!.status).toBe("declined");
    expect(capture.events.map((e) => e.name)).toContain("MeetupDeclined");
  });

  it("rejects the proposer from accepting their own proposal", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const created = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });

    await expect(
      appRouter
        .createCaller(buildSessionContext(a))
        .meetup.acceptProposal({ meetupId: created!.id })
    ).rejects.toThrow(/responder/u);
  });
});

describe("meetup integration — withdraw", () => {
  beforeEach(() => {
    resetDb();
  });

  it("withdrawMeetup lets the proposer retract a pending proposal and emits MeetupWithdrawn", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const proposeCaller = appRouter.createCaller(buildSessionContext(a));
    const created = await proposeCaller.meetup.propose({
      partnerId: b,
      venueId,
      scheduledAt: FUTURE_AT.toISOString(),
    });

    const capture = captureEvents();
    const updated = await proposeCaller.meetup.withdrawMeetup({
      meetupId: created!.id,
    });
    capture.stop();

    expect(updated!.status).toBe("cancelled");
    expect(capture.events.map((e) => e.name)).toContain("MeetupWithdrawn");
    // A withdrawn never-confirmed proposal must NOT notify the receiver as a cancellation.
    expect(capture.events.map((e) => e.name)).not.toContain("MeetupCancelled");
  });

  it("removes the proposal from the proposer's pending list after withdrawal", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const proposeCaller = appRouter.createCaller(buildSessionContext(a));
    const created = await proposeCaller.meetup.propose({
      partnerId: b,
      venueId,
      scheduledAt: FUTURE_AT.toISOString(),
    });

    await proposeCaller.meetup.withdrawMeetup({ meetupId: created!.id });

    const pending = await proposeCaller.meetup.list({ status: "pending" });
    expect(pending.map((m) => m.id)).not.toContain(created!.id);
  });

  it("does not offer the receiver a response to a withdrawn proposal", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const created = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });

    await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.withdrawMeetup({ meetupId: created!.id });

    const receiverCaller = appRouter.createCaller(buildSessionContext(b));
    const receiverPending = await receiverCaller.meetup.list({
      status: "pending",
    });
    expect(receiverPending.map((m) => m.id)).not.toContain(created!.id);

    // Receiver can no longer respond to a withdrawn (now cancelled) proposal.
    await expect(
      receiverCaller.meetup.acceptProposal({ meetupId: created!.id })
    ).rejects.toThrow();
  });

  it("rejects the receiver attempting to withdraw the proposer's proposal", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const created = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });

    await expect(
      appRouter
        .createCaller(buildSessionContext(b))
        .meetup.withdrawMeetup({ meetupId: created!.id })
    ).rejects.toThrow(/proposer/u);
  });

  it("rejects withdrawing a confirmed meetup", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const created = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });
    await appRouter
      .createCaller(buildSessionContext(b))
      .meetup.acceptProposal({ meetupId: created!.id });

    await expect(
      appRouter
        .createCaller(buildSessionContext(a))
        .meetup.withdrawMeetup({ meetupId: created!.id })
    ).rejects.toThrow(/pending/u);
  });
});

describe("meetup integration — counter-propose", () => {
  beforeEach(() => {
    resetDb();
  });

  it("counterPropose swaps roles, increments round, persists new details", async () => {
    const { a, b, venueId } = await seedMatchedPair();
    const created = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });

    // Second venue for the counter
    const [v2] = await db
      .insert(venue)
      .values({ name: "Cafe Two", latitude: 51, longitude: 5, isActive: true })
      .returning();

    const capture = captureEvents();
    const counter = await appRouter
      .createCaller(buildSessionContext(b))
      .meetup.counterPropose({
        meetupId: created!.id,
        venueId: v2!.id,
        scheduledAt: FUTURE_AT_ALT.toISOString(),
      });
    capture.stop();

    expect(counter!.proposerId).toBe(b);
    expect(counter!.receiverId).toBe(a);
    expect(counter!.round).toBe(2);
    expect(counter!.venueId).toBe(v2!.id);
    expect(counter!.scheduledAt.getTime()).toBe(FUTURE_AT_ALT.getTime());
    expect(capture.events.map((e) => e.name)).toContain(
      "MeetupCounterProposed"
    );
  });
});

describe("meetup integration — getConfirmed ordering", () => {
  beforeEach(() => {
    resetDb();
  });

  it("returns confirmed meetups newest-first (desc by scheduledAt)", async () => {
    const { a, b, venueId } = await seedMatchedPair();

    // Earlier meetup
    const early = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      });
    await appRouter
      .createCaller(buildSessionContext(b))
      .meetup.acceptProposal({ meetupId: early!.id });

    // Later meetup
    const late = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.propose({
        partnerId: b,
        venueId,
        scheduledAt: FUTURE_AT_LATER.toISOString(),
      });
    await appRouter
      .createCaller(buildSessionContext(b))
      .meetup.acceptProposal({ meetupId: late!.id });

    const confirmed = await appRouter
      .createCaller(buildSessionContext(a))
      .meetup.getConfirmed();

    expect(confirmed).toHaveLength(2);
    // Newest (later scheduledAt) must come first
    expect(confirmed[0]!.meetupId).toBe(late!.id);
    expect(confirmed[1]!.meetupId).toBe(early!.id);
    expect(confirmed[0]!.scheduledAt.getTime()).toBeGreaterThan(
      confirmed[1]!.scheduledAt.getTime()
    );
  });
});
