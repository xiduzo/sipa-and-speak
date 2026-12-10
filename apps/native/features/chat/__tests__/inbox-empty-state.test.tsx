/**
 * Tests for task #160 — Handle empty inbox state
 *
 * Covers:
 *   - Empty state shown when no chat entries
 *   - Empty state explains the meet-first-message-after gate
 *   - Empty state disappears once an entry exists (open or locked)
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react-native";
import type React from "react";
import ChatsScreen from "@/features/chat/screens/inbox-screen";

const LOCKED_UNTIL_MEET_RE = /locked until you both meet and opt in/iu;

jest.mock("react-native", () => {
  const RN = jest.requireActual("react-native");
  RN.FlatList = ({
    data,
    renderItem,
    testID,
    ListEmptyComponent,
  }: {
    data?: unknown[] | null;
    renderItem: (info: { item: unknown; index: number }) => React.ReactNode;
    testID?: string;
    ListEmptyComponent?: React.ReactNode;
  }) => {
    const { createElement } = require("react");
    if (!data || data.length === 0) {
      return createElement(RN.View, { testID }, ListEmptyComponent);
    }
    return createElement(
      RN.View,
      { testID },
      data.map((item, index) => renderItem({ item, index }))
    );
  };
  return RN;
});

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const mockListEntries = jest.fn();

jest.mock("@/shared/trpc", () => ({
  queryClient: new (require("@tanstack/react-query").QueryClient)(),
  trpc: {
    chat: {
      listEntries: {
        queryOptions: () => ({
          queryKey: ["chat.listEntries"],
          queryFn: mockListEntries,
        }),
      },
    },
  },
}));

function renderWithClient(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mockListEntries.mockReset();
});

describe("#160 — Empty inbox state", () => {
  it("shows empty state when Student has no chat entries", async () => {
    mockListEntries.mockResolvedValue([]);

    renderWithClient(<ChatsScreen />);

    await waitFor(() => {
      expect(screen.getByTestId("empty-inbox")).toBeTruthy();
    });
  });

  it("empty state explains the meet-first-message-after gate", async () => {
    mockListEntries.mockResolvedValue([]);

    renderWithClient(<ChatsScreen />);

    await waitFor(() => {
      expect(screen.getByText(LOCKED_UNTIL_MEET_RE)).toBeTruthy();
    });
  });

  it("empty state is replaced once an open conversation exists", async () => {
    mockListEntries.mockResolvedValue([
      {
        kind: "open",
        id: "conv-1",
        conversationId: "conv-1",
        meetupId: null,
        partner: { id: "u1", name: "Alice", image: null },
        lastMessage: null,
        hasUnread: false,
      },
    ]);

    renderWithClient(<ChatsScreen />);

    await waitFor(() => {
      expect(screen.queryByTestId("empty-inbox")).toBeNull();
      expect(screen.getByText("Alice")).toBeTruthy();
    });
  });

  it("empty state is replaced once a locked teaser exists", async () => {
    const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    mockListEntries.mockResolvedValue([
      {
        kind: "locked",
        id: "meet-1",
        meetupId: "meet-1",
        partner: { id: "u1", name: "Marta", image: null },
        venue: { id: "v1", name: "Stationsplein", photoUrl: null },
        meetupAt: future,
        phase: "scheduled",
      },
    ]);

    renderWithClient(<ChatsScreen />);

    await waitFor(() => {
      expect(screen.queryByTestId("empty-inbox")).toBeNull();
      expect(screen.getByText("Marta")).toBeTruthy();
      expect(screen.getByTestId("locked-entry-meet-1")).toBeTruthy();
    });
  });
});
