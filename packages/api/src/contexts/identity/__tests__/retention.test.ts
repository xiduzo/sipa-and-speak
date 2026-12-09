/**
 * Retention (SPEC "Data Retention & Privacy"): the selection queries, the
 * dry-run default, and enforce mode against pg-mem.
 */
import "../../../__test-support__/harness";

import { beforeEach, describe, expect, it, spyOn } from "bun:test";
import { db } from "@sip-and-speak/db";
import { session, user } from "@sip-and-speak/db/schema/auth";
import { conversation, message } from "@sip-and-speak/db/schema/conversation";
import {
  languageProfile,
  userDeviceToken,
  userInterest,
} from "@sip-and-speak/db/schema/identity";
import { studentComment } from "@sip-and-speak/db/schema/moderation";
import { eq, inArray } from "drizzle-orm";
import { resetDb } from "../../../__test-support__/harness";
import { must } from "../../../lib/must";
import { authoredMessagesPurger } from "../../conversation";
import { commentsPurger } from "../../moderation";
import {
  runRetention,
  selectAccountsDueForPurge,
  selectInactiveAccounts,
} from "../retention";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2031-01-01T03:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);
const purgers = [authoredMessagesPurger, commentsPurger];

async function seed(): Promise<void> {
  const person = (
    id: string,
    extra: Partial<typeof user.$inferInsert> = {}
  ): typeof user.$inferInsert => ({
    id,
    name: id,
    email: `${id}@example.com`,
    createdAt: ago(800),
    updatedAt: ago(800),
    // pg-mem cannot mix an explicit value and `default` for a NOT NULL
    // DEFAULT column across the rows of one insert: always set these.
    role: "student",
    studentStatus: "active",
    ...extra,
  });
  await db.insert(user).values([
    person("idle"), // no activity for > 1 year → inactive
    person("idle-with-session"), // old row, but a session used last month
    person("idle-moderator", { role: "moderator" }),
    person("fresh", { createdAt: ago(30), updatedAt: ago(30) }),
    person("touched", { updatedAt: ago(100) }), // profile changed recently
    person("deleted-61", { deletedAt: ago(61), studentStatus: "removed" }),
    person("deleted-10", { deletedAt: ago(10), studentStatus: "removed" }),
    person("deleted-purged", {
      deletedAt: ago(200),
      purgedAt: ago(100),
      studentStatus: "removed",
    }),
    person("partner", { updatedAt: ago(5) }),
  ]);
  await db.insert(session).values([
    {
      id: "s-1",
      token: "t-1",
      userId: "idle-with-session",
      expiresAt: ago(-7),
      createdAt: ago(400),
      updatedAt: ago(30),
    },
    {
      id: "s-2",
      token: "t-2",
      userId: "idle",
      expiresAt: ago(390),
      createdAt: ago(500),
      updatedAt: ago(400),
    },
  ]);
  // Personal data of the account due for purge.
  await db
    .insert(languageProfile)
    .values({ userId: "deleted-61", onboardingComplete: false });
  await db
    .insert(userInterest)
    .values({ userId: "deleted-61", interest: "jazz_music" });
  await db
    .insert(userDeviceToken)
    .values({ userId: "deleted-61", token: "dev-61", platform: "ios" });
  const [c] = await db
    .insert(conversation)
    .values({ user1Id: "deleted-61", user2Id: "partner", status: "closed" })
    .returning();
  await db.insert(message).values([
    { conversationId: must(c).id, senderId: "deleted-61", content: "hoi" },
    { conversationId: must(c).id, senderId: "partner", content: "hallo" },
  ]);
  await db.insert(studentComment).values([
    { authorId: "deleted-61", targetId: "partner", content: "by" },
    { authorId: "partner", targetId: "deleted-61", content: "about" },
    { authorId: "partner", targetId: "fresh", content: "unrelated" },
  ]);
}

describe("retention selection", () => {
  beforeEach(async () => {
    resetDb();
    await seed();
  });

  it("inactive = no user or session activity for a year; never moderators or deleted", async () => {
    expect(await selectInactiveAccounts(NOW)).toEqual(["idle"]);
  });

  it("due for purge = soft-deleted ≥ 60 days ago and not yet purged", async () => {
    expect(await selectAccountsDueForPurge(NOW)).toEqual(["deleted-61"]);
  });
});

describe("runRetention", () => {
  beforeEach(async () => {
    resetDb();
    await seed();
  });

  it("dry-run (the default mode) changes nothing and reports per category", async () => {
    const info = spyOn(console, "info").mockImplementation(() => undefined);
    const report = await runRetention({ mode: "dry-run", purgers }, NOW);
    info.mockRestore();

    expect(report).toEqual({
      mode: "dry-run",
      inactiveAccounts: 1,
      purgedAccounts: 1,
      rows: {
        deviceTokens: 1,
        languages: 0,
        interests: 1,
        languageProfiles: 1,
        messages: 1,
        comments: 2,
      },
    });
    const idle = must(
      await db.query.user.findFirst({ where: eq(user.id, "idle") })
    );
    expect(idle.deletedAt).toBeNull();
    expect(await db.select().from(message)).toHaveLength(2);
    expect(await selectAccountsDueForPurge(NOW)).toEqual(["deleted-61"]);
  });

  it("enforce soft-deletes inactive accounts and purges due ones, once", async () => {
    const info = spyOn(console, "info").mockImplementation(() => undefined);
    await runRetention({ mode: "enforce", purgers }, NOW);
    const second = await runRetention({ mode: "enforce", purgers }, NOW);
    info.mockRestore();

    const rows = await db
      .select({
        id: user.id,
        deletedAt: user.deletedAt,
        purgedAt: user.purgedAt,
      })
      .from(user)
      .where(inArray(user.id, ["idle", "partner", "deleted-61", "fresh"]));
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(byId.get("idle")?.deletedAt).not.toBeNull();
    expect(byId.get("fresh")?.deletedAt).toBeNull();
    expect(byId.get("deleted-61")?.purgedAt?.getTime()).toBe(NOW.getTime());

    expect((await db.select().from(message)).map((m) => m.senderId)).toEqual([
      "partner",
    ]);
    expect(
      (await db.select().from(studentComment)).map((c) => c.content)
    ).toEqual(["unrelated"]);
    expect(
      await db
        .select()
        .from(userDeviceToken)
        .where(eq(userDeviceToken.userId, "deleted-61"))
    ).toHaveLength(0);
    expect(second.purgedAccounts).toBe(0);
    expect(second.inactiveAccounts).toBe(0);
  });
});
