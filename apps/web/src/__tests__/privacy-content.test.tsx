/**
 * Tests for task #459 — Write the Privacy Statement core content.
 *
 * Covers Feature #437 AC1, AC2, AC4 (the processor / international-transfer
 * section is covered separately by privacy-processors.test.tsx, task #458/#460):
 *   - Controller identity: a named natural person in NL with a working contact,
 *     never a blank controller field
 *   - Data collected (email, name, profile) and the legal basis
 *     (performance of a contract, GDPR Art. 6(1)(b))
 *   - Retention with a link to account deletion (/delete-account)
 *   - GDPR rights including the right to complain to the Autoriteit Persoonsgegevens
 *   - A visible "last updated" date
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PrivacyPage } from "@/routes/privacy";

const PRIVACY_STATEMENT_RE = /privacy statement/iu;
const WHO_IS_RESPONSIBLE_RE = /who is responsible/iu;
const THE_CONTROLLER_OF_YOUR_PERSONAL_RE =
  /the controller of your personal data is/iu;
const V_J_O_C_RE = /V\.J\.O\.C\./u;
const NATURAL_PERSON_BASED_IN_THE_RE =
  /natural\s+person based in the Netherlands/iu;
const HELLO_SIPANDSPEAK_NL_RE = /hello@sipandspeak\.nl/iu;
const PERFORMANCE_OF_A_CONTRACT_RE = /performance of a contract/iu;
const ARTICLE_6_1_B_RE = /Article 6\(1\)\(b\)/iu;
const WE_KEEP_YOUR_DATA_FOR_RE =
  /we keep your data for as long as your account exists/iu;
const DELETE_YOUR_ACCOUNT_RE = /delete your account/iu;
const RIGHT_TO_ACCESS_CORRECT_DELETE_RE =
  /right to access, correct, delete, restrict,\s+or object/iu;
const DATA_PORTABILITY_RE = /data\s+portability/iu;
const AUTORITEIT_PERSOONSGEGEVENS_RE = /autoriteit persoonsgegevens/iu;
const LAST_UPDATED_25_JUNE_2026_RE = /last updated 25 June 2026/iu;

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => null,
}));

describe("#459 — privacy statement core content", () => {
  it("uses a single top-level heading for the statement", () => {
    render(<PrivacyPage />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(PRIVACY_STATEMENT_RE);
  });

  it("names a natural-person controller in the Netherlands and never leaves it blank", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(WHO_IS_RESPONSIBLE_RE)).toBeInTheDocument();
    const controller = screen.getByText(THE_CONTROLLER_OF_YOUR_PERSONAL_RE);
    // The controller field is an invariant: it must carry an identifier and
    // state the natural person is based in the Netherlands.
    expect(controller).toHaveTextContent(V_J_O_C_RE);
    expect(controller).toHaveTextContent(NATURAL_PERSON_BASED_IN_THE_RE);
  });

  it("offers a working contact for data questions and rights requests", () => {
    render(<PrivacyPage />);

    const links = screen.getAllByRole("link", {
      name: HELLO_SIPANDSPEAK_NL_RE,
    });
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "mailto:hello@sipandspeak.nl");
    }
  });

  it("lists the data collected — email, name and profile", () => {
    render(<PrivacyPage />);

    // Target the capitalised <strong> labels in the "What we collect" list,
    // which are distinct from prose mentions elsewhere on the page.
    expect(screen.getByText("Email address")).toBeInTheDocument();
    expect(screen.getByText("Name / display name")).toBeInTheDocument();
    expect(screen.getByText("Profile details")).toBeInTheDocument();
  });

  it("states the legal basis is performance of a contract (GDPR Art. 6(1)(b))", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(PERFORMANCE_OF_A_CONTRACT_RE)).toBeInTheDocument();
    expect(screen.getByText(ARTICLE_6_1_B_RE)).toBeInTheDocument();
  });

  it("explains retention and links to delete the account", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(WE_KEEP_YOUR_DATA_FOR_RE)).toBeInTheDocument();

    const deleteLink = within(screen.getByRole("main")).getByRole("link", {
      name: DELETE_YOUR_ACCOUNT_RE,
    });
    expect(deleteLink).toHaveAttribute("href", "/delete-account");
  });

  it("lists the GDPR rights and the right to complain to the Autoriteit Persoonsgegevens", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(RIGHT_TO_ACCESS_CORRECT_DELETE_RE)
    ).toBeInTheDocument();
    expect(screen.getByText(DATA_PORTABILITY_RE)).toBeInTheDocument();

    const apLink = screen.getByRole("link", {
      name: AUTORITEIT_PERSOONSGEGEVENS_RE,
    });
    expect(apLink).toHaveAttribute(
      "href",
      "https://autoriteitpersoonsgegevens.nl"
    );
  });

  it("shows a visible 'last updated' date", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(LAST_UPDATED_25_JUNE_2026_RE)).toBeInTheDocument();
  });
});
