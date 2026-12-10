/**
 * Route registration and legacy redirects. The `-` prefix keeps this file out
 * of the TanStack file-route tree.
 *
 * Covers:
 *   - Public pages are registered at their published addresses (#462, #463).
 *   - Old /moderator/* links (bookmarks, moderation emails) redirect to the
 *     admin console.
 */
import { isRedirect } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";

import { Route as CommunityCodeRoute } from "./community-code";
import { Route as HomeRoute } from "./index";
import { Route as LegacyFlagDetailRoute } from "./moderator/flags.$flagId";
import { Route as LegacyFlagQueueRoute } from "./moderator/flags.index";
import { Route as PrivacyRoute } from "./privacy";

// vi.mock is hoisted above the imports. The page modules render nothing here; stub them so the routes load without
// the tRPC and auth clients.
vi.mock("@/admin", () => ({}));
vi.mock("@/auth", () => ({}));

// Capture the path each file route registers. The router codegen reads that
// path to build routeTree.gen.ts; the route options stay as written.
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  createFileRoute: (path: string) => (options: object) => ({ path, options }),
}));

interface CapturedRoute {
  options: { beforeLoad?: unknown };
  path: string;
}

const asCaptured = (route: unknown) => route as CapturedRoute;

function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("public routes are registered at their published addresses", () => {
  it("registers the landing page at the site root", () => {
    expect(asCaptured(HomeRoute).path).toBe("/");
  });

  it("registers the privacy statement at /privacy", () => {
    expect(asCaptured(PrivacyRoute).path).toBe("/privacy");
  });

  it("registers the Community Code at /community-code", () => {
    expect(asCaptured(CommunityCodeRoute).path).toBe("/community-code");
  });
});

describe("legacy /moderator links redirect to the admin console", () => {
  it("redirects the flag queue to /admin/flags", () => {
    const beforeLoad = asCaptured(LegacyFlagQueueRoute).options
      .beforeLoad as () => void;
    const thrown = thrownBy(() => beforeLoad());

    expect(isRedirect(thrown)).toBe(true);
    expect((thrown as { options: { to: string } }).options.to).toBe(
      "/admin/flags"
    );
  });

  it("redirects a flag detail to /admin/flags/$flagId with the same id", () => {
    const beforeLoad = asCaptured(LegacyFlagDetailRoute).options
      .beforeLoad as (ctx: { params: { flagId: string } }) => void;
    const thrown = thrownBy(() => beforeLoad({ params: { flagId: "flag-1" } }));

    expect(isRedirect(thrown)).toBe(true);
    expect(
      (thrown as { options: { to: string; params: unknown } }).options
    ).toMatchObject({
      to: "/admin/flags/$flagId",
      params: { flagId: "flag-1" },
    });
  });
});
