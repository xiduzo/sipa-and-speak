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
import { PrivacyPage } from "@/routes/privacy";

const RESEND_RE = /Resend/u;
const ONE_TIME_SIGN_IN_CODES_RE =
  /one-time sign-in codes and\s+account emails/iu;
const RECEIVE_YOUR_EMAIL_ADDRESS_RE = /receive your email address/iu;
const EXPO_RE = /Expo/u;
const APPLE_AND_GOOGLE_PUSH_SERVICES_RE = /Apple and Google push services/iu;
const PUSH_NOTIFICATIONS_RE = /push notifications/iu;
const OUR_OWN_SERVER_IN_THE_RE = /our own server in the Netherlands/iu;
const TRANSFERRED_OUTSIDE_THE_EUROPEAN_ECONOMIC_RE =
  /transferred outside the European Economic Area/iu;
const STANDARD_CONTRACTUAL_CLAUSES_RE = /Standard Contractual Clauses/iu;
const ARTICLE_46_RE = /Article 46/iu;
const APPLE_APNS_ON_IOS_RE = /Apple\s+APNs on iOS/iu;
const GOOGLE_FCM_ON_ANDROID_RE = /Google FCM on Android/iu;
const RECEIVE_A_DEVICE_PUSH_TOKEN_RE = /receive a device push token/iu;
const BASED_IN_THE_UNITED_STATES_RE = /based in the United States/iu;

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => null,
}));

describe("#458 — privacy statement names every confirmed processor", () => {
  it("names Resend as the sign-in email processor and discloses it receives the email address", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(RESEND_RE)).toBeInTheDocument();
    expect(screen.getByText(ONE_TIME_SIGN_IN_CODES_RE)).toBeInTheDocument();
    expect(screen.getByText(RECEIVE_YOUR_EMAIL_ADDRESS_RE)).toBeInTheDocument();
  });

  it("names the push chain — Expo, with Apple and Google push services", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(EXPO_RE)).toBeInTheDocument();
    expect(
      screen.getByText(APPLE_AND_GOOGLE_PUSH_SERVICES_RE)
    ).toBeInTheDocument();
    expect(screen.getByText(PUSH_NOTIFICATIONS_RE)).toBeInTheDocument();
  });

  it("states member data is hosted on an own server in the Netherlands", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(OUR_OWN_SERVER_IN_THE_RE)).toBeInTheDocument();
  });

  it("states the transfer safeguard for data leaving the EEA (SCCs, GDPR Art. 46)", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(TRANSFERRED_OUTSIDE_THE_EUROPEAN_ECONOMIC_RE)
    ).toBeInTheDocument();
    expect(
      screen.getByText(STANDARD_CONTRACTUAL_CLAUSES_RE)
    ).toBeInTheDocument();
    expect(screen.getByText(ARTICLE_46_RE)).toBeInTheDocument();
  });
});

describe("#460 — sub-processors & international-transfer section", () => {
  it("names the underlying push services, not just Expo (Apple APNs + Google FCM)", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(APPLE_APNS_ON_IOS_RE)).toBeInTheDocument();
    expect(screen.getByText(GOOGLE_FCM_ON_ANDROID_RE)).toBeInTheDocument();
  });

  it("discloses that the push chain receives a device push token", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(RECEIVE_A_DEVICE_PUSH_TOKEN_RE)
    ).toBeInTheDocument();
  });

  it("states the US-based providers transfer data outside the EEA under SCCs (Art. 46)", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(BASED_IN_THE_UNITED_STATES_RE)).toBeInTheDocument();
    expect(
      screen.getByText(TRANSFERRED_OUTSIDE_THE_EUROPEAN_ECONOMIC_RE)
    ).toBeInTheDocument();
    expect(
      screen.getByText(STANDARD_CONTRACTUAL_CLAUSES_RE)
    ).toBeInTheDocument();
    expect(screen.getByText(ARTICLE_46_RE)).toBeInTheDocument();
  });
});
