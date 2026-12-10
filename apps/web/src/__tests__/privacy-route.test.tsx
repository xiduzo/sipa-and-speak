/**
 * Tests for task #462 — Publish the /privacy route and verify it is reachable.
 *
 * Covers Feature #437 AC1 reachability at the unit level (production
 * reachability itself is a manual Dokploy deploy check):
 *   - The page is registered at the "/privacy" path (createFileRoute("/privacy"))
 *     so it is generated into the route tree and served at sipandspeak.nl/privacy.
 *   - The deletion link resolves to /delete-account (Gherkin: "The deletion link
 *     resolves from the published page").
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PrivacyPage, Route } from "@/routes/privacy";

const DELETE_YOUR_ACCOUNT_RE = /delete your account/iu;

// Capture the path passed to createFileRoute so we can assert the route is
// registered at "/privacy" — the value that the router codegen reads to build
// routeTree.gen.ts.
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (path: string) => (_options: unknown) => ({ path }),
}));

describe("#462 — /privacy route registration & reachability", () => {
  it("registers the privacy statement at the /privacy path", () => {
    expect((Route as unknown as { path: string }).path).toBe("/privacy");
  });

  it("resolves the deletion link to the account-deletion page", () => {
    render(<PrivacyPage />);

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: DELETE_YOUR_ACCOUNT_RE,
    });
    expect(link.getAttribute("href")).toBe("/delete-account");
  });
});
