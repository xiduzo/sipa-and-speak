/**
 * Tests for task #454 — Finalise the Terms of Use content
 *
 * Covers the Feature #438 acceptance criteria / Gherkin scenarios:
 *   - Member reads who provides the service and how to make contact
 *   - Member reads their account responsibilities, acceptable use (Community
 *     Code), and content ownership
 *   - Member reads the "as is" disclaimer, Dutch governing law, change policy,
 *     and last-updated date
 *   - Provider identity is a populated real name, never a blank or company
 *     placeholder (matches the Privacy Statement controller)
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CommunityCodePage } from "@/routes/community-code";
import { DeleteAccountPage } from "@/routes/delete-account";
import { PrivacyPage } from "@/routes/privacy";
import { TermsPage } from "@/routes/terms";

const TERMS_OF_USE_RE = /terms of use/iu;
const V_J_O_C_RE = /V\.J\.O\.C\./u;
const HELLO_SIPANDSPEAK_NL_RE = /hello@sipandspeak\.nl/iu;
const YOUR_FULL_NAME_RE = /\[Your full name\]/iu;
const COMPANY_RE = /\[company\]/iu;
const RESPONSIBLE_FOR_ACTIVITY_UNDER_YOUR_RE =
  /responsible for activity under your account/iu;
const COMMUNITY_CODE_RE = /community code/iu;
const KEEP_OWNERSHIP_OF_THE_CONTENT_RE =
  /keep ownership of the content you create/iu;
const WITHOUT_WARRANTIES_RE = /without warranties/iu;
const CANNOT_BE_LIMITED_UNDER_DUTCH_RE =
  /cannot be limited under\s+Dutch law/iu;
const GOVERNED_BY_DUTCH_LAW_RE = /governed by Dutch law/iu;
const WE_MAY_UPDATE_THESE_TERMS_RE = /we may update these terms/iu;
const LAST_UPDATED_RE = /Last updated/iu;
const PRIVACY_STATEMENT_RE = /privacy statement/iu;
const DELETE_YOUR_ACCOUNT_RE = /delete your account/iu;

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => null,
}));

describe("#454 — Terms of Use content", () => {
  it("names the provider and offers a way to make contact", () => {
    render(<TermsPage />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(TERMS_OF_USE_RE);

    // Provider identity is shown and matches the Privacy Statement controller.
    expect(screen.getByText(V_J_O_C_RE)).toBeInTheDocument();

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: HELLO_SIPANDSPEAK_NL_RE,
    });
    expect(link).toHaveAttribute("href", "mailto:hello@sipandspeak.nl");
  });

  it("does not leave a blank or company placeholder for the provider", () => {
    render(<TermsPage />);

    expect(screen.queryByText(YOUR_FULL_NAME_RE)).not.toBeInTheDocument();
    expect(screen.queryByText(COMPANY_RE)).not.toBeInTheDocument();
  });

  it("states account responsibilities, acceptable use, and content ownership", () => {
    render(<TermsPage />);

    expect(
      screen.getByText(RESPONSIBLE_FOR_ACTIVITY_UNDER_YOUR_RE)
    ).toBeInTheDocument();

    const communityLink = within(screen.getByRole("main")).getByRole("link", {
      name: COMMUNITY_CODE_RE,
    });
    expect(communityLink).toHaveAttribute("href", "/community-code");

    expect(
      screen.getByText(KEEP_OWNERSHIP_OF_THE_CONTENT_RE)
    ).toBeInTheDocument();
  });

  it("includes an as-is disclaimer, Dutch governing law, change policy, and last-updated date", () => {
    render(<TermsPage />);

    expect(screen.getByText(WITHOUT_WARRANTIES_RE)).toBeInTheDocument();
    expect(
      screen.getByText(CANNOT_BE_LIMITED_UNDER_DUTCH_RE)
    ).toBeInTheDocument();
    expect(screen.getByText(GOVERNED_BY_DUTCH_LAW_RE)).toBeInTheDocument();
    expect(screen.getByText(WE_MAY_UPDATE_THESE_TERMS_RE)).toBeInTheDocument();
    expect(screen.getByText(LAST_UPDATED_RE)).toBeInTheDocument();
  });

  it("links to the Privacy Statement", () => {
    render(<TermsPage />);

    const privacyLink = within(screen.getByRole("main")).getByRole("link", {
      name: PRIVACY_STATEMENT_RE,
    });
    expect(privacyLink).toHaveAttribute("href", "/privacy");
  });
});

describe("#455 — /terms cross-links resolve to live pages", () => {
  it("exposes cross-links to the Privacy Statement, Community Code, and account deletion", () => {
    render(<TermsPage />);
    const main = within(screen.getByRole("main"));

    expect(
      main.getByRole("link", { name: PRIVACY_STATEMENT_RE })
    ).toHaveAttribute("href", "/privacy");
    expect(main.getByRole("link", { name: COMMUNITY_CODE_RE })).toHaveAttribute(
      "href",
      "/community-code"
    );
    expect(
      main.getByRole("link", { name: DELETE_YOUR_ACCOUNT_RE })
    ).toHaveAttribute("href", "/delete-account");
  });

  // A cross-link only "resolves" if its target route module is real and the
  // page actually renders. Importing and rendering each target guards against a
  // link pointing at a route that exists in source but is missing or broken.
  it("each cross-link target renders a real page rather than a missing page", () => {
    const { unmount: unmountPrivacy } = render(<PrivacyPage />);
    expect(screen.getAllByRole("heading", { level: 1 }).length).toBe(1);
    unmountPrivacy();

    const { unmount: unmountCommunity } = render(<CommunityCodePage />);
    expect(screen.getAllByRole("heading", { level: 1 }).length).toBe(1);
    unmountCommunity();

    render(<DeleteAccountPage />);
    expect(screen.getAllByRole("heading", { level: 1 }).length).toBe(1);
  });
});
