/**
 * Tests for task #461 — Finalise Community Code content aligned with Moderation policy
 *
 * Covers the Gherkin scenarios for Feature #439:
 *   - Member reads the expected conduct (respect, authenticity, keeping safe)
 *   - Member learns how to report a violation (in-app tools + support email only)
 *   - Member learns the consequences (warning, suspension, permanent removal)
 *     aligned with the removal / re-registration-prevention policy
 *   - Reporting section avoids channels that do not exist
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CommunityCodePage } from "@/routes/community-code";
import { TermsPage } from "@/routes/terms";

const COMMUNITY_CODE_RE = /community code/iu;
const BE_RESPECTFUL_RE = /be respectful/iu;
const NO_HARASSMENT_HATE_SPEECH_DISCRIMINATION_RE =
  /no harassment,\s*hate speech, discrimination, or bullying/iu;
const BE_GENUINE_RE = /be genuine/iu;
const USE_A_REAL_NAME_AND_RE = /use a real name and real details/iu;
const KEEP_EACH_OTHER_SAFE_RE = /keep each other safe/iu;
const MEET_IN_PUBLIC_PLACES_RE = /meet in public places/iu;
const IN_APP_REPORTING_TOOLS_RE = /in-app\s+reporting tools/iu;
const HELLO_SIPANDSPEAK_NL_RE = /hello@sipandspeak\.nl/iu;
const PHONE_HOTLINE_CALL_US_WHATSAPP_RE =
  /phone|hotline|call us|whatsapp|telegram|discord|twitter|instagram|facebook|postal|hotline/iu;
const WARNING_SUSPENSION_OR_PERMANENT_REMOVAL_RE =
  /warning, suspension, or permanent\s+removal/iu;
const AT_OUR_DISCRETION_AND_DEPENDING_RE =
  /at our discretion and depending on\s+severity/iu;

// Capture the path passed to createFileRoute so we can assert the route is
// registered at the public `/community-code` address (task #463, AC1).
const { createFileRouteMock } = vi.hoisted(() => ({
  createFileRouteMock: vi.fn((_path: string) => () => null),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: createFileRouteMock,
}));

describe("#461 — Community Code conduct", () => {
  it("renders without authentication with a single top-level heading", () => {
    render(<CommunityCodePage />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(COMMUNITY_CODE_RE);
  });

  it("describes being respectful, being genuine, and keeping each other safe", () => {
    render(<CommunityCodePage />);

    // Be respectful
    expect(screen.getByText(BE_RESPECTFUL_RE)).toBeInTheDocument();
    expect(
      screen.getByText(NO_HARASSMENT_HATE_SPEECH_DISCRIMINATION_RE)
    ).toBeInTheDocument();

    // Be genuine / authenticity
    expect(screen.getByText(BE_GENUINE_RE)).toBeInTheDocument();
    expect(screen.getByText(USE_A_REAL_NAME_AND_RE)).toBeInTheDocument();

    // Keep each other safe
    expect(screen.getByText(KEEP_EACH_OTHER_SAFE_RE)).toBeInTheDocument();
    expect(screen.getByText(MEET_IN_PUBLIC_PLACES_RE)).toBeInTheDocument();
  });
});

describe("#461 — reporting a violation", () => {
  it("points members to the in-app reporting tools and the support email", () => {
    render(<CommunityCodePage />);

    const section = within(screen.getByTestId("report-section"));
    expect(section.getByText(IN_APP_REPORTING_TOOLS_RE)).toBeInTheDocument();

    const link = section.getByRole("link", {
      name: HELLO_SIPANDSPEAK_NL_RE,
    });
    expect(link).toHaveAttribute("href", "mailto:hello@sipandspeak.nl");
  });

  it("names no reporting channel that does not exist", () => {
    render(<CommunityCodePage />);

    const section = screen.getByTestId("report-section");
    // Only the in-app tools and the support email are live channels — no phone
    // line, hotline, WhatsApp, Discord, social handles, or postal address.
    expect(section.textContent).not.toMatch(PHONE_HOTLINE_CALL_US_WHATSAPP_RE);
  });
});

describe("#461 — consequences aligned with Moderation policy", () => {
  it("describes a warning, suspension, or permanent removal", () => {
    render(<CommunityCodePage />);

    const text = screen.getByText(WARNING_SUSPENSION_OR_PERMANENT_REMOVAL_RE);
    expect(text).toBeInTheDocument();
  });

  it("frames consequences at moderator discretion depending on severity", () => {
    render(<CommunityCodePage />);

    expect(
      screen.getByText(AT_OUR_DISCRETION_AND_DEPENDING_RE)
    ).toBeInTheDocument();
  });
});

describe("#463 — /community-code route is published and discoverable", () => {
  // Scenario: Member opens the Community Code page (route registration / AC1)
  it("registers a file route at the public /community-code address", () => {
    expect(createFileRouteMock).toHaveBeenCalledWith("/community-code");
  });

  // Scenario: Member reaches the Community Code from the Terms page
  it("is linked from the Terms page", () => {
    render(<TermsPage />);

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: COMMUNITY_CODE_RE,
    });
    expect(link).toHaveAttribute("href", "/community-code");
  });
});
