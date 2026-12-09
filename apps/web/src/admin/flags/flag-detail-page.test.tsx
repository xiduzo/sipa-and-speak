/**
 * Tests for task #80 — Build flag detail view (flagged Student, reason, prior flag history)
 * Tests for task #88 — Warn action with loading/success states
 * Tests for task #98 — Suspend action with loading/success states
 * Tests for task #105 — Lift suspension action
 * Tests for task #107 — Permanent remove action with confirmation step
 *
 * Renders the real FlagDetailPage. Only the data boundary (react-query, tRPC)
 * and the router Link are stubbed: each test sets the query result and the
 * state of each mutation, then reads the page.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FlagDetailPage } from "./flag-detail-page";

type MutationName =
  | "warnStudent"
  | "suspendStudent"
  | "liftSuspension"
  | "removeStudent";

interface MutationState {
  isError?: boolean;
  isPending?: boolean;
  isSuccess?: boolean;
}

const { mockUseQuery, mutationStates, mutate } = vi.hoisted(() => ({
  mockUseQuery: vi.fn(),
  mutationStates: {} as Partial<Record<string, MutationState>>,
  mutate: {} as Record<string, ReturnType<typeof vi.fn>>,
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (options: { mutationKey: [string] }) => {
    const [name] = options.mutationKey;
    mutate[name] ??= vi.fn();
    return {
      isError: false,
      isPending: false,
      isSuccess: false,
      ...mutationStates[name],
      mutate: mutate[name],
    };
  },
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a {...props} href={to}>
      {children}
    </a>
  ),
}));

vi.mock("@/shared/trpc", () => {
  const mutation = (name: string) => ({
    mutationOptions: vi.fn((opts: object) => ({
      mutationKey: [name],
      ...opts,
    })),
  });
  return {
    trpc: {
      moderation: {
        getFlagDetail: {
          queryOptions: vi.fn((input: unknown) => ({
            queryKey: ["getFlagDetail", input],
          })),
        },
        listOpenFlags: {
          queryOptions: vi.fn(() => ({ queryKey: ["listOpenFlags"] })),
        },
        warnStudent: mutation("warnStudent"),
        suspendStudent: mutation("suspendStudent"),
        liftSuspension: mutation("liftSuspension"),
        removeStudent: mutation("removeStudent"),
      },
    },
  };
});

const ACTION_NO_LONGER_AVAILABLE_RE = /action no longer available/iu;

const baseFlag = {
  flagId: "flag-abc",
  flaggedStudent: {
    id: "user-2",
    name: "Jane Doe" as string | null,
    removed: false,
    suspended: false,
  },
  reason: "Disruptive behaviour",
  detail: "Kept interrupting" as string | null,
  submittedAt: "2026-04-10T09:15:00.000Z",
  priorFlags: [] as Array<{
    reason: string;
    outcome: string | null;
    resolvedAt: string;
  }>,
};

type Flag = typeof baseFlag;

function withStudent(patch: Partial<Flag["flaggedStudent"]>): Flag {
  return {
    ...baseFlag,
    flaggedStudent: { ...baseFlag.flaggedStudent, ...patch },
  };
}

function renderPage(
  flag: Flag | undefined,
  mutations: Partial<Record<MutationName, MutationState>> = {}
) {
  mockUseQuery.mockReturnValue({
    data: flag,
    status: flag ? "success" : "error",
    fetchStatus: "idle",
  });
  Object.assign(mutationStates, mutations);
  return render(<FlagDetailPage flagId="flag-abc" />);
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(mutationStates)) {
    delete mutationStates[key];
  }
  for (const key of Object.keys(mutate)) {
    delete mutate[key];
  }
});

describe("#80 — Flag detail view", () => {
  it("renders full flag detail with name, reason, detail, and timestamp", () => {
    renderPage(baseFlag);

    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("Disruptive behaviour")).toBeInTheDocument();
    expect(screen.getByText("Kept interrupting")).toBeInTheDocument();
    expect(
      screen.getByText(
        `Submitted ${new Date(baseFlag.submittedAt).toLocaleString()}`
      )
    ).toBeInTheDocument();
  });

  it("shows prior flag history when Student has prior resolved flags", () => {
    renderPage({
      ...baseFlag,
      priorFlags: [
        {
          reason: "Aggressive tone",
          outcome: "resolved",
          resolvedAt: "2026-03-01T11:00:00.000Z",
        },
      ],
    });

    expect(screen.getByText("Aggressive tone")).toBeInTheDocument();
    expect(screen.getByText("Outcome: resolved")).toBeInTheDocument();
    expect(screen.queryByText("No prior flags.")).not.toBeInTheDocument();
  });

  it("shows empty state message when Student has no prior resolved flags", () => {
    renderPage(baseFlag);

    expect(screen.getByText("No prior flags.")).toBeInTheDocument();
  });

  it("shows removed-Student notice and disables warn/suspend when removed is true", () => {
    renderPage(withStudent({ name: null, removed: true }));

    expect(screen.getByText("Student removed")).toBeInTheDocument();
    expect(screen.getByTestId("btn-warn")).toBeDisabled();
    expect(screen.getByTestId("btn-suspend")).toBeDisabled();
  });

  it("does not show removed-Student notice when Student is present", () => {
    renderPage(baseFlag);

    expect(screen.queryByText("Student removed")).not.toBeInTheDocument();
  });
});

describe("#88 — Warn action on flag detail view", () => {
  it("Warn button is visible and enabled for an active Student", () => {
    renderPage(baseFlag);

    const btn = screen.getByTestId("btn-warn");
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveTextContent("Warn");

    fireEvent.click(btn);
    expect(mutate.warnStudent).toHaveBeenCalledWith({ flagId: "flag-abc" });
  });

  it("Warn button is disabled with tooltip for a suspended Student", () => {
    renderPage(withStudent({ suspended: true }));

    expect(screen.getByTestId("btn-warn")).toBeDisabled();
    expect(
      screen.getAllByTitle("Student is already suspended").length
    ).toBeGreaterThan(0);
  });

  it("Warn button is disabled with tooltip for a removed Student", () => {
    renderPage(withStudent({ removed: true }));

    expect(screen.getByTestId("btn-warn")).toBeDisabled();
    expect(
      screen.getAllByTitle("Student has already been removed").length
    ).toBeGreaterThan(0);
  });

  it("shows loading state while warn is pending", () => {
    renderPage(baseFlag, { warnStudent: { isPending: true } });

    const btn = screen.getByTestId("btn-warn");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Warning…");
  });

  it("shows resolved confirmation on warn success", () => {
    renderPage(baseFlag, { warnStudent: { isSuccess: true } });

    expect(screen.getByTestId("warn-success")).toHaveTextContent(
      "Warning issued. The flag has been resolved."
    );
    expect(screen.queryByTestId("btn-warn")).not.toBeInTheDocument();
  });
});

describe("#98 — Suspend action on flag detail view", () => {
  it("Suspend button is visible and enabled for an active Student", () => {
    renderPage(baseFlag);

    const btn = screen.getByTestId("btn-suspend");
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveTextContent("Suspend");

    fireEvent.click(btn);
    expect(mutate.suspendStudent).toHaveBeenCalledWith({ flagId: "flag-abc" });
  });

  it("Suspend button is disabled with tooltip for an already-suspended Student", () => {
    renderPage(withStudent({ suspended: true }));

    expect(screen.getByTestId("btn-suspend")).toBeDisabled();
    expect(
      screen.getAllByTitle("Student is already suspended").length
    ).toBeGreaterThan(0);
  });

  it("Suspend button is disabled with tooltip for a removed Student", () => {
    renderPage(withStudent({ removed: true }));

    expect(screen.getByTestId("btn-suspend")).toBeDisabled();
    expect(
      screen.getAllByTitle("Student has already been removed").length
    ).toBeGreaterThan(0);
  });

  it("shows loading state while suspend is pending", () => {
    renderPage(baseFlag, { suspendStudent: { isPending: true } });

    const btn = screen.getByTestId("btn-suspend");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Suspending…");
  });

  it("shows resolved confirmation on suspend success", () => {
    renderPage(baseFlag, { suspendStudent: { isSuccess: true } });

    expect(screen.getByTestId("suspend-success")).toHaveTextContent(
      "Student suspended. The flag has been resolved."
    );
    expect(screen.queryByTestId("btn-suspend")).not.toBeInTheDocument();
  });

  it("shows error message when suspend action is no longer available", () => {
    renderPage(baseFlag, { suspendStudent: { isError: true } });

    expect(screen.getByTestId("suspend-error")).toHaveTextContent(
      ACTION_NO_LONGER_AVAILABLE_RE
    );
  });
});

describe("#105 — Lift suspension action", () => {
  it("Lift Suspension button visible for suspended Student", () => {
    renderPage(withStudent({ suspended: true }));

    const btn = screen.getByTestId("btn-lift-suspension");
    expect(btn).not.toBeDisabled();

    fireEvent.click(btn);
    expect(mutate.liftSuspension).toHaveBeenCalledWith({ targetId: "user-2" });
  });

  it("Lift Suspension button not shown for active Student", () => {
    renderPage(baseFlag);

    expect(screen.queryByTestId("btn-lift-suspension")).not.toBeInTheDocument();
  });

  it("shows loading state while lift is pending", () => {
    renderPage(withStudent({ suspended: true }), {
      liftSuspension: { isPending: true },
    });

    const btn = screen.getByTestId("btn-lift-suspension");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Lifting…");
  });

  it("shows success confirmation after lift", () => {
    renderPage(withStudent({ suspended: true }), {
      liftSuspension: { isSuccess: true },
    });

    expect(screen.getByTestId("lift-suspension-success")).toHaveTextContent(
      "Suspension lifted"
    );
  });
});

describe("#88 — Edge cases", () => {
  it("shows error message when warn action is no longer available (stale click)", () => {
    renderPage(baseFlag, { warnStudent: { isError: true } });

    expect(screen.getByTestId("warn-error")).toHaveTextContent(
      ACTION_NO_LONGER_AVAILABLE_RE
    );
  });
});

describe("#107 — Permanent remove action with confirmation step", () => {
  it("Remove button is visible and enabled for an active Student", () => {
    renderPage(baseFlag);

    const btn = screen.getByTestId("btn-remove");
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveTextContent("Remove permanently");
  });

  it("Remove button is not visible for an already-removed Student", () => {
    renderPage(withStudent({ name: null, removed: true }));

    expect(screen.queryByTestId("btn-remove")).not.toBeInTheDocument();
  });

  it("Confirmation dialog is shown after clicking Remove", () => {
    renderPage(baseFlag);
    expect(screen.queryByTestId("confirm-dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("btn-remove"));

    const dialog = screen.getByTestId("confirm-dialog");
    expect(dialog).toHaveTextContent("irreversible");
    expect(screen.getByTestId("btn-confirm-remove")).toBeInTheDocument();
    expect(screen.getByTestId("btn-dismiss-remove")).toBeInTheDocument();
    expect(mutate.removeStudent).not.toHaveBeenCalled();
  });

  it("Clicking Confirm removes the Student; pending shows a loading state", () => {
    const { unmount } = renderPage(baseFlag);
    fireEvent.click(screen.getByTestId("btn-remove"));
    fireEvent.click(screen.getByTestId("btn-confirm-remove"));

    expect(mutate.removeStudent).toHaveBeenCalledWith({ flagId: "flag-abc" });
    expect(screen.queryByTestId("confirm-dialog")).not.toBeInTheDocument();
    unmount();

    renderPage(baseFlag, { removeStudent: { isPending: true } });
    const btn = screen.getByTestId("btn-remove");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Removing…");
  });

  it("Clicking Dismiss closes the dialog without removing", () => {
    renderPage(baseFlag);
    fireEvent.click(screen.getByTestId("btn-remove"));

    fireEvent.click(screen.getByTestId("btn-dismiss-remove"));

    expect(screen.queryByTestId("confirm-dialog")).not.toBeInTheDocument();
    expect(mutate.removeStudent).not.toHaveBeenCalled();
  });

  it("Success state shown after removal", () => {
    renderPage(baseFlag, { removeStudent: { isSuccess: true } });

    expect(screen.getByTestId("remove-success")).toHaveTextContent(
      "Student permanently removed. The flag has been resolved."
    );
    expect(screen.queryByTestId("btn-remove")).not.toBeInTheDocument();
  });
});
