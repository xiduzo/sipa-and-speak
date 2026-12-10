/**
 * Tests for the public landing page (/).
 *
 * Covers the customer-facing marketing page and, importantly, that the legal
 * pages remain reachable from the footer (Privacy, Terms, Community Code,
 * Delete account) — the trust links a potential member needs before signing up.
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomePage } from "@/routes/index";

const FIND_A_LANGUAGE_BUDDY_RE = /find a language buddy/iu;
const SPEAKS_THE_LANGUAGE_YOU_RE_RE = /speaks the language you’re\s*learning/iu;
const EINDHOVEN_RE = /eindhoven/iu;
const REQUEST_AN_INVITE_RE = /request an invite/iu;
const LEGAL_RE = /legal/iu;
const PRIVACY_STATEMENT_RE = /privacy statement/iu;
const TERMS_OF_USE_RE = /terms of use/iu;
const COMMUNITY_CODE_RE = /community code/iu;
const DELETE_YOUR_ACCOUNT_RE = /delete your account/iu;
const MADE_IN_EINDHOVEN_THE_NETHERLANDS_RE =
  /made in eindhoven, the netherlands/iu;

// Capture the path passed to createFileRoute so we can assert the landing page
// is registered at the site root.
const { createFileRouteMock } = vi.hoisted(() => ({
  createFileRouteMock: vi.fn((_path: string) => () => null),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: createFileRouteMock,
}));

describe("landing page — registration & hero", () => {
  it("registers a file route at the site root", () => {
    expect(createFileRouteMock).toHaveBeenCalledWith("/");
  });

  it("leads with the product promise", () => {
    render(<HomePage />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(FIND_A_LANGUAGE_BUDDY_RE);

    expect(screen.getByText(SPEAKS_THE_LANGUAGE_YOU_RE_RE)).toBeInTheDocument();
    expect(screen.getAllByText(EINDHOVEN_RE).length).toBeGreaterThan(0);
  });

  it("offers a clear way to get started", () => {
    render(<HomePage />);

    const ctas = screen.getAllByRole("link", { name: REQUEST_AN_INVITE_RE });
    expect(ctas.length).toBeGreaterThan(0);
    for (const cta of ctas) {
      expect(cta).toHaveAttribute(
        "href",
        expect.stringContaining("mailto:hello@sipandspeak.nl")
      );
    }
  });
});

describe("landing page — footer legal links", () => {
  it("links to every legal page from the footer", () => {
    render(<HomePage />);

    const legal = within(screen.getByRole("navigation", { name: LEGAL_RE }));

    expect(
      legal.getByRole("link", { name: PRIVACY_STATEMENT_RE })
    ).toHaveAttribute("href", "/privacy");
    expect(legal.getByRole("link", { name: TERMS_OF_USE_RE })).toHaveAttribute(
      "href",
      "/terms"
    );
    expect(
      legal.getByRole("link", { name: COMMUNITY_CODE_RE })
    ).toHaveAttribute("href", "/community-code");
    expect(
      legal.getByRole("link", { name: DELETE_YOUR_ACCOUNT_RE })
    ).toHaveAttribute("href", "/delete-account");
  });

  it("places the product in Eindhoven", () => {
    render(<HomePage />);
    expect(
      screen.getAllByText(MADE_IN_EINDHOVEN_THE_NETHERLANDS_RE).length
    ).toBeGreaterThan(0);
  });
});
