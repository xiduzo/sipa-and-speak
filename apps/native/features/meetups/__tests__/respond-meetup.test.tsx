/**
 * Tests for task #71 — Build proposal response UI (accept / counter-propose / decline)
 * Tests for task #73 — Enforce max 5 counter-proposal rounds — remove counter option at round 5
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react-native";
import type React from "react";
import RespondMeetupScreen from "@/features/meetups/screens/respond-meetup-screen";

// ── Router mock ───────────────────────────────────────────────────────────────

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => ({}),
}));

// ── tRPC / query mock ─────────────────────────────────────────────────────────

const mockAccept = jest
  .fn()
  .mockResolvedValue({ id: "m-1", status: "confirmed" });
const mockCounter = jest.fn().mockResolvedValue({ id: "m-1" });
const mockDecline = jest
  .fn()
  .mockResolvedValue({ id: "m-1", status: "declined" });
const mockInvalidate = jest.fn();

const baseProposal = {
  meetupId: "meetup-1",
  round: 1,
  canCounterPropose: true,
  venue: {
    id: "v-1",
    name: "Atlas Building",
    description: null,
    photoUrl: null,
  },
  scheduledAt: new Date("2026-06-01T14:00:00Z"),
  proposer: { id: "proposer-1", name: "Alice", image: null },
};

let mockProposalData: typeof baseProposal | null = baseProposal;

jest.mock("@/shared/trpc", () => ({
  trpc: {
    meetup: {
      getPendingIncoming: {
        queryOptions: () => ({
          queryKey: ["getPendingIncoming"],
          queryFn: async () => mockProposalData,
        }),
      },
      acceptProposal: {
        mutationOptions: (opts: {
          onSuccess?: () => void;
          onError?: (e: Error) => void;
        }) => ({
          mutationFn: mockAccept,
          onSuccess: opts.onSuccess,
          onError: opts.onError,
        }),
      },
      counterPropose: {
        mutationOptions: (opts: {
          onSuccess?: () => void;
          onError?: (e: Error) => void;
        }) => ({
          mutationFn: mockCounter,
          onSuccess: opts.onSuccess,
          onError: opts.onError,
        }),
      },
      declineProposal: {
        mutationOptions: (opts: {
          onSuccess?: () => void;
          onError?: (e: Error) => void;
        }) => ({
          mutationFn: mockDecline,
          onSuccess: opts.onSuccess,
          onError: opts.onError,
        }),
      },
      list: { queryOptions: () => ({ queryKey: ["list"] }) },
      pendingCount: { queryOptions: () => ({ queryKey: ["pendingCount"] }) },
      getAvailableSlots: {
        queryOptions: () => ({ queryKey: ["slots"], queryFn: async () => [] }),
      },
    },
    venue: {
      listForPicker: {
        queryOptions: () => ({
          queryKey: ["venues"],
          queryFn: async () => [
            { id: "v-1", name: "Atlas Building", description: null },
          ],
        }),
      },
    },
  },
  queryClient: { invalidateQueries: mockInvalidate },
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

beforeEach(() => {
  mockBack.mockClear();
  mockAccept.mockClear();
  mockCounter.mockClear();
  mockDecline.mockClear();
  mockInvalidate.mockClear();
  mockProposalData = { ...baseProposal, round: 1, canCounterPropose: true };
});

// ─── Task #71: proposal details displayed ─────────────────────────────────────

describe("#71 — Proposal response UI", () => {
  it("displays the proposed location, date/time, and round number", async () => {
    renderWithQuery(<RespondMeetupScreen />);

    await waitFor(() => {
      expect(screen.getByTestId("round-label")).toBeTruthy();
      expect(screen.getByTestId("proposal-venue")).toBeTruthy();
      expect(screen.getByTestId("proposal-datetime")).toBeTruthy();
    });

    const roundChildren = screen.getByTestId("round-label").props.children;
    const roundText = Array.isArray(roundChildren)
      ? roundChildren.join("")
      : String(roundChildren);
    expect(roundText).toContain("Round 1");
    expect(screen.getByTestId("proposal-venue").props.children).toBe(
      "Atlas Building"
    );
    // formatted as "EEE HH:mm" via date-fns in device local; just assert presence + non-empty
    expect(
      String(screen.getByTestId("proposal-datetime").props.children).length
    ).toBeGreaterThan(0);
  });

  it("shows Accept, Counter-propose, and Decline actions at round 1", async () => {
    renderWithQuery(<RespondMeetupScreen />);

    await waitFor(() => {
      expect(screen.getByTestId("accept-btn")).toBeTruthy();
      expect(screen.getByTestId("counter-propose-btn")).toBeTruthy();
      expect(screen.getByTestId("decline-btn")).toBeTruthy();
    });
  });

  it("shows empty state when there is no incoming proposal", async () => {
    mockProposalData = null;
    renderWithQuery(<RespondMeetupScreen />);

    await waitFor(() => {
      expect(screen.getByTestId("no-proposal-state")).toBeTruthy();
    });
  });
});

// ─── Task #73: round 5 hides counter-propose ──────────────────────────────────

describe("#73 — Round enforcement in UI", () => {
  it("hides Counter-propose action at round 5", async () => {
    mockProposalData = { ...baseProposal, round: 5, canCounterPropose: false };

    renderWithQuery(<RespondMeetupScreen />);

    await waitFor(() => {
      expect(screen.getByTestId("accept-btn")).toBeTruthy();
    });

    expect(screen.queryByTestId("counter-propose-btn")).toBeNull();
    expect(screen.getByTestId("decline-btn")).toBeTruthy();
  });

  it("shows Counter-propose action at round 4", async () => {
    mockProposalData = { ...baseProposal, round: 4, canCounterPropose: true };

    renderWithQuery(<RespondMeetupScreen />);

    await waitFor(() => {
      expect(screen.getByTestId("counter-propose-btn")).toBeTruthy();
    });
  });
});
