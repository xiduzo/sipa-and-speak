/**
 * Tests for task #84 — Handle empty queue and removed-Student edge states.
 *
 * Renders the real FlagQueuePage. Only the data boundary (react-query, tRPC)
 * and the router Link are stubbed.
 *
 * Covers:
 *   - Empty flag queue shows empty state message
 *   - No runtime error when queue returns empty
 *   - Queue entries link to the flag detail
 *   - Removed Student shows a "Removed student" label
 *   - Detail view removed-Student notice (in flag-detail-page.test.tsx)
 */
import { render, screen } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FlagQueuePage } from "./flag-queue-page";

const mockUseQuery = vi.fn();
vi.mock("@tanstack/react-query", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

const PATH_PARAM_RE = /\$(?<key>\w+)/gu;

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    to: string;
    params?: Record<string, string>;
  }) => (
    <a
      {...props}
      href={to.replace(
        PATH_PARAM_RE,
        (...match: unknown[]) =>
          params?.[(match.at(-1) as { key: string }).key] ?? ""
      )}
    >
      {children}
    </a>
  ),
}));

vi.mock("@/shared/trpc", () => ({
  trpc: {
    moderation: {
      listOpenFlags: {
        queryOptions: vi.fn(() => ({ queryKey: ["listOpenFlags"] })),
      },
    },
  },
}));

const LOADING_RE = /loading flag queue/iu;
const JANE_DOE_RE = /jane doe/iu;

interface QueueFlag {
  flaggedStudent: { id: string; name: string | null };
  flagId: string;
  reason: string;
  submittedAt: string;
}

function givenQueue(flags: QueueFlag[]) {
  mockUseQuery.mockReturnValue({
    data: flags,
    status: "success",
    fetchStatus: "idle",
  });
}

describe("#84 — Flag queue edge states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading state while the queue is fetched", () => {
    mockUseQuery.mockReturnValue({
      data: undefined,
      status: "pending",
      fetchStatus: "fetching",
    });

    render(<FlagQueuePage />);

    expect(screen.getByText(LOADING_RE)).toBeInTheDocument();
  });

  it("shows empty state message when no open flags exist", () => {
    givenQueue([]);

    render(<FlagQueuePage />);

    expect(screen.getByTestId("empty-queue")).toHaveTextContent(
      "No open flags. All caught up!"
    );
  });

  it("renders without error when queue returns empty array", () => {
    givenQueue([]);

    expect(() => render(<FlagQueuePage />)).not.toThrow();
  });

  it("renders flag entries that link to the flag detail", () => {
    givenQueue([
      {
        flagId: "flag-1",
        flaggedStudent: { id: "user-1", name: "Jane Doe" },
        reason: "SPAM",
        submittedAt: "2026-04-10T09:00:00.000Z",
      },
    ]);

    render(<FlagQueuePage />);

    expect(screen.queryByTestId("empty-queue")).not.toBeInTheDocument();
    const entry = screen.getByRole("link", { name: JANE_DOE_RE });
    expect(entry).toHaveAttribute("href", "/admin/flags/flag-1");
    expect(entry).toHaveTextContent("SPAM");
  });

  it("shows 'Removed student' label for flags with null student name", () => {
    givenQueue([
      {
        flagId: "flag-removed",
        flaggedStudent: { id: "user-ghost", name: null },
        reason: "HARASSMENT",
        submittedAt: "2026-04-10T09:00:00.000Z",
      },
    ]);

    render(<FlagQueuePage />);

    expect(screen.getByText("Removed student")).toBeInTheDocument();
  });
});
