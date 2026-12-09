/**
 * Tests for task #458 — Audit and confirm every external service that processes member data.
 *
 * This locks the processor audit (docs/legal/sub-processor-audit.md) against content
 * drift: the Privacy Statement must keep naming every confirmed processor and state the
 * transfer safeguard. Underpins Feature #437 AC3 (the statement names every processor).
 *
 * Covers:
 *   - The email processor (Resend) is named and its data (email) disclosed
 *   - The push chain (Expo, Apple, Google) is named
 *   - The hosting location (own server, Netherlands) is stated
 *   - The international-transfer safeguard (SCCs, GDPR Art. 46) is stated
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => null,
}));

import { PrivacyPage } from "@/routes/privacy";

describe("#458 — privacy statement names every confirmed processor", () => {
  it("names Resend as the sign-in email processor and discloses it receives the email address", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(/Resend/u)).toBeInTheDocument();
    expect(
      screen.getByText(/one-time sign-in codes and\s+account emails/iu)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/receive your email address/iu)
    ).toBeInTheDocument();
  });

  it("names the push chain — Expo, with Apple and Google push services", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(/Expo/u)).toBeInTheDocument();
    expect(
      screen.getByText(/Apple and Google push services/iu)
    ).toBeInTheDocument();
    expect(screen.getByText(/push notifications/iu)).toBeInTheDocument();
  });

  it("states member data is hosted on an own server in the Netherlands", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/our own server in the Netherlands/iu)
    ).toBeInTheDocument();
  });

  it("states the transfer safeguard for data leaving the EEA (SCCs, GDPR Art. 46)", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/transferred outside the European Economic Area/iu)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Standard Contractual Clauses/iu)
    ).toBeInTheDocument();
    expect(screen.getByText(/Article 46/iu)).toBeInTheDocument();
  });
});

describe("#460 — sub-processors & international-transfer section", () => {
  it("names the underlying push services, not just Expo (Apple APNs + Google FCM)", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(/Apple\s+APNs on iOS/iu)).toBeInTheDocument();
    expect(screen.getByText(/Google FCM on Android/iu)).toBeInTheDocument();
  });

  it("discloses that the push chain receives a device push token", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/receive a device push token/iu)
    ).toBeInTheDocument();
  });

  it("states the US-based providers transfer data outside the EEA under SCCs (Art. 46)", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/based in the United States/iu)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/transferred outside the European Economic Area/iu)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Standard Contractual Clauses/iu)
    ).toBeInTheDocument();
    expect(screen.getByText(/Article 46/iu)).toBeInTheDocument();
  });
});
