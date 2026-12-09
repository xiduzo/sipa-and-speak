import { redirect } from "@tanstack/react-router";

import { authClient } from "@/auth";
import { trpcClient } from "@/shared/trpc";

/**
 * The one client-side guard of the admin console, run by the `/admin` layout
 * route for every admin page. It is a convenience only: every admin procedure
 * is a server-side `moderatorProcedure`, which is the real authorization.
 *
 * No session sends the visitor to /login. A signed-in non-moderator goes back
 * to the public landing page, because students use the native app.
 */
export async function requireModerator(): Promise<void> {
  const session = await authClient.getSession();
  if (!session.data) {
    throw redirect({ to: "/login" });
  }
  const isModerator = await trpcClient.moderation.amIModerator
    .query()
    .catch(() => false);
  if (!isModerator) {
    throw redirect({ to: "/" });
  }
}
