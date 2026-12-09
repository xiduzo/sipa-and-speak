/**
 * Tests for task #462 — the /privacy page is reachable and links onward.
 *
 * The route registration at "/privacy" is covered in routes/-routes.test.tsx.
 *   - The deletion link resolves to /delete-account (Gherkin: "The deletion link
 *     resolves from the published page").
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PrivacyPage } from "./privacy-page";

const DELETE_YOUR_ACCOUNT_RE = /delete your account/iu;

describe("#462 — /privacy reachability", () => {
  it("resolves the deletion link to the account-deletion page", () => {
    render(<PrivacyPage />);

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: DELETE_YOUR_ACCOUNT_RE,
    });
    expect(link.getAttribute("href")).toBe("/delete-account");
  });
});
