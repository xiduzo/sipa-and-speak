import { db } from "@sip-and-speak/db";
import { user } from "@sip-and-speak/db/schema/auth";
import { initTRPC, TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";

import type { Context } from "./context";

export const t = initTRPC.context<Context>().create();

export const { router } = t;

export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required",
      cause: "No session",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
    },
  });
});

/** The session user fields the moderator check reads. */
export interface SessionUserRole {
  id: string;
  role?: string | null;
}

/**
 * Whether the session's user has the `moderator` role. Better-Auth puts `role`
 * on the session user (an `additionalFields` entry in packages/auth); when a
 * session was built without it, the role is read from the user row.
 */
export async function isModerator(
  sessionUser: SessionUserRole
): Promise<boolean> {
  if (typeof sessionUser.role === "string") {
    return sessionUser.role === "moderator";
  }
  const [row] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, sessionUser.id))
    .limit(1);
  return row?.role === "moderator";
}

// Authorization for moderator/admin-only actions: the `role` column on the
// user. MODERATOR_EMAILS only bootstraps that column at startup
// (`ensureModeratorRoles`, apps/server).
export const moderatorProcedure = protectedProcedure.use(
  async ({ ctx, next }) => {
    if (!(await isModerator(ctx.session.user))) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Moderator access required",
      });
    }
    return next({ ctx });
  }
);
