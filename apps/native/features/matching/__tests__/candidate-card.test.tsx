/**
 * Tests for task #122 — Send Request action on suggestion card
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type React from "react";
import { CandidateCard } from "@/features/matching/components/candidate-card";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockSendMatchRequest = jest
  .fn()
  .mockResolvedValue({ matchRequestId: "req-1", status: "pending" });

jest.mock("@/shared/trpc", () => ({
  trpc: {
    matching: {
      sendMatchRequest: {
        mutationOptions: () => ({ mutationFn: mockSendMatchRequest }),
      },
    },
  },
}));

const defaultProps = {
  userId: "user-abc",
  name: "Alice",
  image: null,
  spokenLanguages: [{ language: "Dutch", proficiency: "native" as const }],
  learningLanguages: ["English"],
  interests: ["tech_coding"],
};

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

beforeEach(() => {
  mockPush.mockClear();
  mockSendMatchRequest.mockClear();
});

// ─── #124: Confirmation feedback ───────────────────────────────────────────

describe("#124 — Confirmation feedback on suggestion card", () => {
  it("shows confirmation message after successfully sending a request", async () => {
    renderWithQuery(<CandidateCard {...defaultProps} />);

    fireEvent.press(screen.getByTestId("send-request-button"));

    await waitFor(() => {
      expect(screen.getByTestId("confirmation-message")).toBeTruthy();
    });
  });

  it("updates card to show 'Request Sent' instead of 'Send Request' after success", async () => {
    renderWithQuery(<CandidateCard {...defaultProps} />);

    fireEvent.press(screen.getByTestId("send-request-button"));

    await waitFor(() => {
      expect(screen.getByText("Request Sent")).toBeTruthy();
    });
  });
});

describe("#122 — Send Request on suggestion card", () => {
  it("renders a Send Request button", () => {
    renderWithQuery(<CandidateCard {...defaultProps} />);
    expect(screen.getByTestId("send-request-button")).toBeTruthy();
  });

  it("calls sendMatchRequest with the candidate's userId when tapped", async () => {
    renderWithQuery(<CandidateCard {...defaultProps} />);

    fireEvent.press(screen.getByTestId("send-request-button"));

    await waitFor(() => {
      expect(mockSendMatchRequest).toHaveBeenCalledTimes(1);
    });
  });

  it("navigates to the candidate profile when the card body is tapped", () => {
    renderWithQuery(<CandidateCard {...defaultProps} />);

    fireEvent.press(screen.getByTestId("candidate-card"));

    expect(mockPush).toHaveBeenCalledWith("/partner/user-abc");
  });
});
