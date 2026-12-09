/**
 * Tests for task #159 — Sort conversations by most recent message activity
 *
 * Covers:
 *   - Inbox renders entries in API-provided order (sort is API-side)
 *   - Locked teasers appear above open conversations
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react-native";
import type React from "react";
import ChatsScreen from "@/features/chat/screens/inbox-screen";

const ALICE_OR_BOB_RE = /^(?:Alice|Bob)/u;
const MARTA_OR_BOB_RE = /^(?:Marta|Bob)/u;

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

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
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

describe("#159 — Inbox sort order", () => {
  it("renders entries in API-provided order", async () => {
    mockListEntries.mockResolvedValue([
      {
        kind: "open",
        id: "conv-recent",
        conversationId: "conv-recent",
        meetupId: null,
        partner: { id: "u1", name: "Alice (recent)", image: null },
        lastMessage: {
          id: "m1",
          content: "hi",
          createdAt: new Date("2024-01-10T10:00:00Z"),
        },
        hasUnread: false,
      },
      {
        kind: "open",
        id: "conv-older",
        conversationId: "conv-older",
        meetupId: null,
        partner: { id: "u2", name: "Bob (older)", image: null },
        lastMessage: {
          id: "m2",
          content: "hi",
          createdAt: new Date("2024-01-01T10:00:00Z"),
        },
        hasUnread: false,
      },
    ]);

    renderWithClient(<ChatsScreen />);

    await waitFor(() => {
      const texts = screen
        .getAllByText(ALICE_OR_BOB_RE)
        .map((n) => String(n.props.children));
      expect(texts.indexOf("Alice (recent)")).toBeLessThan(
        texts.indexOf("Bob (older)")
      );
    });
  });

  it("locked teaser appears above open conversation when API returns locked first", async () => {
    const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    mockListEntries.mockResolvedValue([
      {
        kind: "locked",
        id: "meet-1",
        meetupId: "meet-1",
        partner: { id: "u1", name: "Marta (locked)", image: null },
        venue: { id: "v1", name: "Stationsplein", photoUrl: null },
        meetupAt: future,
        phase: "scheduled",
      },
      {
        kind: "open",
        id: "conv-old",
        conversationId: "conv-old",
        meetupId: null,
        partner: { id: "u2", name: "Bob (open)", image: null },
        lastMessage: null,
        hasUnread: false,
      },
    ]);

    renderWithClient(<ChatsScreen />);

    await waitFor(() => {
      const texts = screen
        .getAllByText(MARTA_OR_BOB_RE)
        .map((n) => String(n.props.children));
      expect(texts.indexOf("Marta (locked)")).toBeLessThan(
        texts.indexOf("Bob (open)")
      );
    });
  });
});
