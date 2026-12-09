/**
 * Integration tests for soft-delete account behavior (#447/#446).
 *
 * Drives the real tRPC caller through the in-memory pg-mem harness to verify
 * that deleting an account:
 *   - retains the user row but scrubs PII and stamps `deletedAt`,
 *   - records AccountDeleted, on which Scheduling and Conversation clean up
 *     their own data (ADR-0005):
 *   - cancels in-progress meetups (never silently cascade-deletes them),
 *   - closes open conversations (history preserved),
 *   - removes the user from the matching pool,
 *   - revokes sessions / credentials / device tokens,
 *   - notifies the partner via ProposalsCancelledByCascade,
 *   - hides the deleted user from discover, and
 *   - blocks the partner from acting on the meetup afterwards.
 */
import "../../../__test-support__/harness";

import { beforeEach, describe, expect, it } from "bun:test";
import type { Subscriber } from "@sip-and-speak/contracts/events";
import { db } from "@sip-and-speak/db";
import { account, session, user } from "@sip-and-speak/db/schema/auth";
import { conversation } from "@sip-and-speak/db/schema/conversation";
import {
  languageProfile,
  userDeviceToken,
  userInterest,
  userLanguage,
} from "@sip-and-speak/db/schema/identity";
import { matchRequest, studentMatch } from "@sip-and-speak/db/schema/matching";
import { meetup, venue } from "@sip-and-speak/db/schema/scheduling";
import { eq } from "drizzle-orm";
import {
  buildSessionContext,
  captureEvents,
  drainOutbox,
  resetDb,
} from "../../../__test-support__/harness";
import { inSequence } from "../../../lib/in-sequence";
import { must } from "../../../lib/must";
import { appRouter } from "../../../routers";
import { conversationSubscribers } from "../../conversation";
import { schedulingSubscribers } from "../../scheduling";

/** Deliver AccountDeleted to its owners' subscribers, as the relay would. */
const settleCascade = () =>
  drainOutbox([...schedulingSubscribers, ...conversationSubscribers]);

const A = "del-A"; // the account being deleted
const B = "del-B"; // the partner

const FUTURE_AT = new Date("2099-09-01T18:00:00Z");

async function seedPairWithMeetup(): Promise<{
  venueId: string;
  meetupId: string;
  conversationId: string;
}> {
  await db.insert(user).values([
    {
      id: A,
      name: "Alice",
      surname: "Anderson",
      email: "alice@example.com",
      image: "https://img/a.png",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: B,
      name: "Bob",
      surname: "Baker",
      email: "bob@example.com",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);
  // Both are in the matching pool.
  await db.insert(languageProfile).values([
    { userId: A, onboardingComplete: true },
    { userId: B, onboardingComplete: true },
  ]);
  await db.insert(userLanguage).values([
    { userId: A, language: "en", type: "spoken" },
    { userId: A, language: "nl", type: "learning" },
    { userId: B, language: "nl", type: "spoken" },
    { userId: B, language: "en", type: "learning" },
  ]);
  await db.insert(userInterest).values([
    { userId: A, interest: "jazz_music" },
    { userId: B, interest: "jazz_music" },
  ]);
  await db.insert(session).values({
    id: "sess-A",
    token: "tok-A",
    userId: A,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await db.insert(account).values({
    id: "acct-A",
    accountId: "acct-A",
    providerId: "credential",
    userId: A,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await db
    .insert(userDeviceToken)
    .values({ userId: A, token: "device-A", platform: "ios" });

  const [v] = await db
    .insert(venue)
    .values({
      name: "Cafe Del",
      latitude: 51.4,
      longitude: 5.45,
      isActive: true,
    })
    .returning();
  const [m] = await db
    .insert(meetup)
    .values({
      proposerId: A,
      receiverId: B,
      venueId: must(v).id,
      scheduledAt: FUTURE_AT,
      status: "confirmed",
    })
    .returning();
  const [c] = await db
    .insert(conversation)
    .values({
      user1Id: A,
      user2Id: B,
      meetupId: must(m).id,
      status: "open",
    })
    .returning();
  return {
    venueId: must(v).id,
    meetupId: must(m).id,
    conversationId: must(c).id,
  };
}

describe("account deletion — soft delete (#447/#446)", () => {
  beforeEach(() => {
    resetDb();
  });

  it("retains a scrubbed, soft-deleted user row instead of hard-deleting", async () => {
    await seedPairWithMeetup();
    const caller = appRouter.createCaller(buildSessionContext(A));

    await caller.profile.deleteAccount();

    const [row] = await db.select().from(user).where(eq(user.id, A));
    expect(row).toBeDefined();
    expect(must(row).deletedAt).not.toBeNull();
    expect(must(row).studentStatus).toBe("removed");
    expect(must(row).name).toBe("Deleted user");
    expect(must(row).surname).toBeNull();
    expect(must(row).image).toBeNull();
    expect(must(row).email).not.toBe("alice@example.com");
  });

  it("records AccountDeleted with the scrub, leaving other contexts' rows to their owners", async () => {
    const { meetupId, conversationId } = await seedPairWithMeetup();
    const capture = captureEvents();
    const caller = appRouter.createCaller(buildSessionContext(A));

    await caller.profile.deleteAccount();
    capture.stop();

    const deleted = capture.events.filter((e) => e.name === "AccountDeleted");
    expect(deleted).toHaveLength(1);
    expect((must(deleted[0]).payload as { userId: string }).userId).toBe(A);

    // Identity no longer writes Scheduling's or Conversation's tables: until
    // the relay delivers AccountDeleted, the meetup and conversation are as
    // they were.
    const [m] = await db.select().from(meetup).where(eq(meetup.id, meetupId));
    expect(must(m).status).toBe("confirmed");
    const [c] = await db
      .select()
      .from(conversation)
      .where(eq(conversation.id, conversationId));
    expect(must(c).status).toBe("open");
  });

  it("an AccountDeleted redelivery changes nothing and records no event", async () => {
    await seedPairWithMeetup();
    const caller = appRouter.createCaller(buildSessionContext(A));
    await caller.profile.deleteAccount();
    await settleCascade();

    // At-least-once delivery: replay AccountDeleted to every owner subscriber,
    // as a relay retry would.
    const capture = captureEvents();
    const replay = [
      ...schedulingSubscribers,
      ...conversationSubscribers,
    ].filter(
      (s) => s.event === "AccountDeleted"
    ) as Subscriber<"AccountDeleted">[];
    expect(replay).toHaveLength(2);
    await inSequence(replay, (s) =>
      s.handle({ userId: A, deletedAt: new Date() }, { eventId: "redelivery" })
    );
    capture.stop();

    expect(capture.events).toHaveLength(0);
  });

  it("cancels in-progress meetups and notifies the partner", async () => {
    const { meetupId } = await seedPairWithMeetup();
    const capture = captureEvents();
    const caller = appRouter.createCaller(buildSessionContext(A));

    await caller.profile.deleteAccount();
    await settleCascade();
    capture.stop();

    const [m] = await db.select().from(meetup).where(eq(meetup.id, meetupId));
    expect(must(m).status).toBe("cancelled");

    const cascade = capture.events.filter(
      (e) => e.name === "ProposalsCancelledByCascade"
    );
    expect(cascade).toHaveLength(1);
    const payload = must(cascade[0]).payload as {
      targetId: string;
      peerIds: string[];
    };
    expect(payload.targetId).toBe(A);
    expect(payload.peerIds).toEqual([B]);
  });

  it("closes open conversations and revokes auth + matching eligibility", async () => {
    const { conversationId } = await seedPairWithMeetup();
    const caller = appRouter.createCaller(buildSessionContext(A));

    await caller.profile.deleteAccount();
    await settleCascade();

    const [c] = await db
      .select()
      .from(conversation)
      .where(eq(conversation.id, conversationId));
    expect(must(c).status).toBe("closed");

    expect(
      await db.select().from(session).where(eq(session.userId, A))
    ).toHaveLength(0);
    expect(
      await db.select().from(account).where(eq(account.userId, A))
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(userDeviceToken)
        .where(eq(userDeviceToken.userId, A))
    ).toHaveLength(0);

    const [lp] = await db
      .select()
      .from(languageProfile)
      .where(eq(languageProfile.userId, A));
    expect(must(lp).onboardingComplete).toBe(false);
  });

  it("excludes the deleted user from discover", async () => {
    await seedPairWithMeetup();
    // B discovers A before deletion.
    const before = await appRouter
      .createCaller(buildSessionContext(B))
      .matching.discover({});
    expect(before.partners.map((p) => p.userId)).toContain(A);

    await appRouter
      .createCaller(buildSessionContext(A))
      .profile.deleteAccount();

    const after = await appRouter
      .createCaller(buildSessionContext(B))
      .matching.discover({});
    expect(after.partners.map((p) => p.userId)).not.toContain(A);
  });

  it("blocks the partner from rescheduling/proposing against a deleted account", async () => {
    const { venueId, meetupId } = await seedPairWithMeetup();
    // Need a match so propose passes the match guard; deletion-guard must win first.
    const [req] = await db
      .insert(matchRequest)
      .values({ requesterId: A, receiverId: B, status: "accepted" })
      .returning();
    await db.insert(studentMatch).values({
      studentAId: A,
      studentBId: B,
      matchRequestId: must(req).id,
      status: "matched",
    });

    await appRouter
      .createCaller(buildSessionContext(A))
      .profile.deleteAccount();

    const bCaller = appRouter.createCaller(buildSessionContext(B));
    const expectedMsg =
      "Sorry, this user has deleted their account in the middle of the process";

    await expect(
      bCaller.meetup.proposeReschedule({
        meetupId,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      })
    ).rejects.toThrow(expectedMsg);

    await expect(
      bCaller.meetup.propose({
        partnerId: A,
        venueId,
        scheduledAt: FUTURE_AT.toISOString(),
      })
    ).rejects.toThrow(expectedMsg);
  });
});
