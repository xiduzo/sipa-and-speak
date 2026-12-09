/** Moderator authorization reads `user.role`; MODERATOR_EMAILS only bootstraps it. */
import "../../../__test-support__/harness";

import { beforeEach, describe, expect, it } from "bun:test";
import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { eq } from "drizzle-orm";
import { resetDb } from "../../../__test-support__/harness";
import { isModerator } from "../../../index";
import { appRouter } from "../../../routers";
import { ensureModeratorRoles } from "../moderator-roles";

const roleOf = async (id: string) =>
  (await db.query.user.findFirst({ where: eq(user.id, id) }))?.role;

describe("ensureModeratorRoles", () => {
  beforeEach(async () => {
    resetDb();
    await db.insert(user).values([
      // pg-mem cannot mix an explicit value and `default` for a NOT NULL
      // DEFAULT column across rows of one insert: set `role` on every row.
      { id: "m", name: "M", email: "Mod@Example.com", role: "student" },
      { id: "s", name: "S", email: "student@example.com", role: "student" },
      { id: "x", name: "X", email: "ex-mod@example.com", role: "moderator" },
    ]);
  });

  it("promotes listed emails case-insensitively and is idempotent", async () => {
    expect(await ensureModeratorRoles([" mod@example.com "])).toBe(1);
    expect(await ensureModeratorRoles(["mod@example.com"])).toBe(0);
    expect(await roleOf("m")).toBe("moderator");
    expect(await roleOf("s")).toBe("student");
  });

  it("never demotes a moderator who left the list", async () => {
    await ensureModeratorRoles([]);
    await ensureModeratorRoles(["mod@example.com"]);
    expect(await roleOf("x")).toBe("moderator");
  });
});

describe("moderator authorization", () => {
  beforeEach(async () => {
    resetDb();
    await db.insert(user).values([
      { id: "m", name: "M", email: "m@example.com", role: "moderator" },
      { id: "s", name: "S", email: "s@example.com", role: "student" },
    ]);
  });

  const sessionFor = (id: string, role?: string) =>
    ({
      auth: null,
      session: {
        session: { id: `sess-${id}`, userId: id },
        user: { id, email: `${id}@example.com`, ...(role ? { role } : {}) },
      },
    }) as never;

  it("reads the role from the session, or from the user row when absent", async () => {
    expect(await isModerator({ id: "s", role: "moderator" })).toBe(true);
    expect(await isModerator({ id: "m", role: "student" })).toBe(false);
    expect(await isModerator({ id: "m" })).toBe(true);
    expect(await isModerator({ id: "s" })).toBe(false);
  });

  it("amIModerator and moderatorProcedure follow the role column", async () => {
    const mod = appRouter.createCaller(sessionFor("m"));
    const student = appRouter.createCaller(sessionFor("s"));
    expect(await mod.moderation.amIModerator()).toBe(true);
    expect(await student.moderation.amIModerator()).toBe(false);
    await expect(student.moderation.listOpenFlags()).rejects.toThrow(
      "Moderator access required"
    );
  });
});
