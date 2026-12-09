/**
 * Tests for task #149 — Mark messages as read when Student views the conversation
 *
 * Covers:
 *   - chat.markRead is called when the conversation screen mounts (focus)
 *   - Re-visiting the conversation calls markRead again
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react-native";
import type React from "react";
import ChatScreen from "@/features/chat/screens/conversation-screen";

// ── FlatList mock ─────────────────────────────────────────────────────────────

jest.mock("react-native", () => {
  const RN = jest.requireActual("react-native");
  RN.FlatList = ({
    data,
    renderItem,
    testID,
    ListEmptyComponent,
  }: {
    data?: unknown[] | null;
    renderItem: ({
      item,
      index,
    }: {
      item: unknown;
      index: number;
    }) => React.ReactNode;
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

// ── Router mock ───────────────────────────────────────────────────────────────

let capturedFocusEffect: (() => void) | null = null;

jest.mock("expo-router", () => {
  const { useEffect } = require("react");
  return {
    useLocalSearchParams: () => ({ conversationId: "conv-1" }),
    useRouter: () => ({ back: jest.fn() }),
    useFocusEffect: (cb: () => void) => {
      capturedFocusEffect = cb;
      // Only fire once on mount (simulates initial screen focus)
      useEffect(() => {
        cb();
      }, []); // eslint-disable-line react-hooks/exhaustive-deps
    },
  };
});

// ── Auth mock ─────────────────────────────────────────────────────────────────

jest.mock("@/shared/auth-client", () => ({
  authClient: {
    useSession: () => ({ data: { user: { id: "alice" } } }),
  },
}));

// ── tRPC mock ─────────────────────────────────────────────────────────────────

const mockMarkRead = jest.fn().mockResolvedValue({ lastReadAt: new Date() });

jest.mock("@/shared/trpc", () => ({
  trpc: {
    chat: {
      getMessages: {
        queryOptions: (_input: unknown, _opts: unknown) => ({
          queryKey: ["chat.getMessages", "conv-1"],
          queryFn: async () => ({ messages: [] }),
        }),
      },
      listEntries: {
        queryOptions: () => ({
          queryKey: ["chat.listEntries"],
          queryFn: async () => [],
        }),
      },
      markRead: {
        mutationOptions: () => ({
          mutationFn: mockMarkRead,
        }),
      },
    },
    messaging: {
      sendMessage: {
        mutationOptions: (opts: {
          onSuccess?: () => void;
          onError?: (e: Error) => void;
        }) => ({
          mutationFn: jest.fn(),
          onSuccess: opts.onSuccess,
          onError: opts.onError,
        }),
      },
      setPresence: {
        mutationOptions: () => ({
          mutationFn: jest.fn().mockResolvedValue({ ok: true }),
        }),
      },
    },
  },
}));

// ── Component import ──────────────────────────────────────────────────────────

function Wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  mockMarkRead.mockClear();
  capturedFocusEffect = null;
});

describe("#149 — Mark messages as read on view", () => {
  it("calls markRead when the conversation screen gets focus", async () => {
    render(<ChatScreen />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(mockMarkRead).toHaveBeenCalledWith(
        { conversationId: "conv-1" },
        expect.anything()
      );
    });
  });

  it("calls markRead again when the Student re-focuses the screen", async () => {
    render(<ChatScreen />, { wrapper: Wrapper });

    // Initial focus
    await waitFor(() => expect(mockMarkRead).toHaveBeenCalledTimes(1));

    // Simulate re-focus
    if (capturedFocusEffect) {
      capturedFocusEffect();
    }

    await waitFor(() => expect(mockMarkRead).toHaveBeenCalledTimes(2));
  });
});
