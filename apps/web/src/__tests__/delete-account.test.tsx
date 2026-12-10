/**
 * Tests for task #419 — Public /delete-account route with deletion instructions
 *
 * Covers:
 *   - Page renders without authentication and shows the in-app deletion steps
 *   - Page discloses the full cascade of deleted data (profile, matches, chats, meet-ups)
 *   - Page states deletion is immediate and irreversible with no recovery
 *   - Page notes data retention
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeleteAccountPage } from "@/routes/delete-account";

const DELETE_YOUR_SIP_SPEAK_ACCOUNT_RE = /delete your sip & speak account/iu;
const GO_TO_YOUR_PROFILE_RE = /go to your Profile/iu;
const TAP_DELETE_ACCOUNT_RE = /Tap Delete account/iu;
const CONFIRM_WHEN_PROMPTED_RE = /Confirm when prompted/iu;
const PERMANENTLY_DELETES_ALL_ASSOCIATED_DATA_RE =
  /permanently deletes all associated data/iu;
const IMMEDIATE_AND_IRREVERSIBLE_RE = /immediate and irreversible/iu;
const NO_RECOVERY_RE = /no recovery/iu;
const KEPT_FOR_THE_SAFETY_OF_RE = /kept for the safety of the\s+community/iu;
const YOUR_IDENTITY_IS_REMOVED_RE = /your identity is removed/iu;
const RETENTION_NOTE_IS_PROVISIONAL_RE = /retention note is provisional/iu;
const HELLO_SIPANDSPEAK_NL_RE = /hello@sipandspeak\.nl/iu;
const FROM_THE_ADDRESS_LINKED_TO_RE =
  /from the address linked to your account/iu;
const WITHIN_30_DAYS_OF_A_RE = /within 30 days of a verified/iu;
const FOCUS_VISIBLE_RING_RE = /focus-visible:ring/u;

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => null,
}));

describe("#419 — public /delete-account instructions page", () => {
  it("renders without authentication and shows the in-app deletion steps", () => {
    render(<DeleteAccountPage />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(DELETE_YOUR_SIP_SPEAK_ACCOUNT_RE);

    expect(screen.getByText(GO_TO_YOUR_PROFILE_RE)).toBeInTheDocument();
    expect(screen.getByText(TAP_DELETE_ACCOUNT_RE)).toBeInTheDocument();
    expect(screen.getByText(CONFIRM_WHEN_PROMPTED_RE)).toBeInTheDocument();
  });

  it("discloses that all associated data is deleted and lists it", () => {
    render(<DeleteAccountPage />);

    expect(
      screen.getByText(PERMANENTLY_DELETES_ALL_ASSOCIATED_DATA_RE)
    ).toBeInTheDocument();

    const deletedData = within(screen.getByTestId("deleted-data"));
    expect(deletedData.getByText("Your profile")).toBeInTheDocument();
    expect(deletedData.getByText("Your matches")).toBeInTheDocument();
    expect(deletedData.getByText("Your chats")).toBeInTheDocument();
    expect(deletedData.getByText("Your meet-ups")).toBeInTheDocument();
  });

  it("states deletion is immediate and irreversible with no recovery", () => {
    render(<DeleteAccountPage />);

    expect(screen.getByText(IMMEDIATE_AND_IRREVERSIBLE_RE)).toBeInTheDocument();
    expect(screen.getByText(NO_RECOVERY_RE)).toBeInTheDocument();
  });

  it("states retained moderation records keep their history with identity removed", () => {
    render(<DeleteAccountPage />);

    expect(screen.getByText(KEPT_FOR_THE_SAFETY_OF_RE)).toBeInTheDocument();
    expect(screen.getByText(YOUR_IDENTITY_IS_REMOVED_RE)).toBeInTheDocument();
    // The provisional placeholder must be gone once the audit is reflected.
    expect(
      screen.queryByText(RETENTION_NOTE_IS_PROVISIONAL_RE)
    ).not.toBeInTheDocument();
  });
});

describe("#423 — email fallback for members who cannot access the app", () => {
  it("offers an email path to request deletion", () => {
    render(<DeleteAccountPage />);

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: HELLO_SIPANDSPEAK_NL_RE,
    });
    expect(link).toHaveAttribute("href", "mailto:hello@sipandspeak.nl");
  });

  it("states the member must email from the address linked to their account", () => {
    render(<DeleteAccountPage />);

    expect(screen.getByText(FROM_THE_ADDRESS_LINKED_TO_RE)).toBeInTheDocument();
  });

  it("states the 30-day fulfillment window", () => {
    render(<DeleteAccountPage />);

    expect(screen.getByText(WITHIN_30_DAYS_OF_A_RE)).toBeInTheDocument();
  });
});

describe("#420 — responsive & accessible deletion page", () => {
  it("uses a single top-level heading", () => {
    render(<DeleteAccountPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("organizes content under section sub-headings", () => {
    render(<DeleteAccountPage />);

    expect(
      screen.getAllByRole("heading", { level: 2 }).length
    ).toBeGreaterThanOrEqual(4);
  });

  it("renders the email link as a keyboard-focusable anchor with a visible focus style", () => {
    render(<DeleteAccountPage />);

    const link = within(screen.getByRole("main")).getByRole("link", {
      name: HELLO_SIPANDSPEAK_NL_RE,
    });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "mailto:hello@sipandspeak.nl");
    expect(link.className).toMatch(FOCUS_VISIBLE_RING_RE);
  });
});
