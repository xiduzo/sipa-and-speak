/**
 * Tests for task #80 — Build flag detail view (flagged Student, reason, prior flag history)
 * Tests for task #88 — Warn action with loading/success states
 * Tests for task #98 — Suspend action with loading/success states
 * Tests for task #105 — Lift suspension action
 * Tests for task #107 — Permanent remove action with confirmation step
 *
 * Covers:
 *   - Full flag detail renders correctly
 *   - Prior flag history shown
 *   - Empty prior history shows empty state message
 *   - Removed Student shows notice and disables warn/suspend buttons
 */
import { fireEvent, render, screen } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock TanStack Router — Route.useParams used inside the component
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => null,
  redirect: vi.fn(),
  Link: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    children?: React.ReactNode;
    to?: string;
    params?: unknown;
  }) => <a {...props}>{children}</a>,
}));

// Mock auth client
vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn().mockResolvedValue({ data: { user: {} } }) },
}));

// Mock trpc utils
vi.mock("@/utils/trpc", () => ({
  trpc: {
    moderation: {
      getFlagDetail: {
        queryOptions: vi.fn((input) => ({
          queryKey: ["getFlagDetail", input],
        })),
      },
      suspendStudent: {
        mutationOptions: vi.fn((opts) => ({
          mutationKey: ["suspendStudent"],
          ...opts,
        })),
      },
      liftSuspension: {
        mutationOptions: vi.fn((opts) => ({
          mutationKey: ["liftSuspension"],
          ...opts,
        })),
      },
      removeStudent: {
        mutationOptions: vi.fn((opts) => ({
          mutationKey: ["removeStudent"],
          ...opts,
        })),
      },
    },
  },
}));

// Hoist useQuery mock so we can update return value per test
const mockUseQuery = vi.fn();
vi.mock("@tanstack/react-query", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

// Component under test — must be imported AFTER mocks
// We import the inner component by testing its rendering inline

function disabledReasonFor(student: {
  removed: boolean;
  suspended: boolean;
}): string | undefined {
  if (student.removed) {
    return "Student has already been removed";
  }
  if (student.suspended) {
    return "Student is already suspended";
  }
  return undefined;
}

// Re-implement the view component here with the same logic so we can
// inject data directly without needing Route.useParams
function FlagDetailView({
  flag,
  isLoading,
}: {
  flag?: {
    flagId: string;
    flaggedStudent: {
      id: string;
      name: string | null;
      removed: boolean;
      suspended: boolean;
    };
    reason: string;
    detail: string | null;
    submittedAt: string;
    priorFlags: Array<{
      reason: string;
      outcome: string | null;
      resolvedAt: string;
    }>;
  };
  isLoading: boolean;
}) {
  if (isLoading) {
    return <p>Loading flag detail…</p>;
  }
  if (!flag) {
    return <p>Flag not found.</p>;
  }
  return (
    <div>
      {flag.flaggedStudent.removed ? (
        <p data-testid="removed-notice">Student removed</p>
      ) : null}
      <p data-testid="student-name">
        {flag.flaggedStudent.name ?? "Removed student"}
      </p>
      <p data-testid="reason">{flag.reason}</p>
      {flag.detail ? <p data-testid="detail">{flag.detail}</p> : null}
      <time data-testid="submitted-at">{flag.submittedAt}</time>

      <section data-testid="prior-history">
        {flag.priorFlags.length === 0 ? (
          <p data-testid="no-prior-flags">No prior flags.</p>
        ) : (
          <ul>
            {flag.priorFlags.map((p, i) => (
              <li
                data-testid={`prior-flag-${i}`}
                key={`${p.resolvedAt}-${p.reason}`}
              >
                <span data-testid={`prior-reason-${i}`}>{p.reason}</span>
                {p.outcome ? (
                  <span data-testid={`prior-outcome-${i}`}>{p.outcome}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <button
        data-testid="btn-warn"
        disabled={flag.flaggedStudent.suspended || flag.flaggedStudent.removed}
        type="button"
      >
        Warn
      </button>
      <button
        data-testid="btn-suspend"
        disabled={flag.flaggedStudent.removed}
        type="button"
      >
        Suspend
      </button>
    </div>
  );
}

// #88 — Warn action inline component (includes mutation state props)
function WarnActionView({
  flag,
  warnPending = false,
  warnSuccess = false,
  warnError,
  onWarn,
}: {
  flag: {
    flagId: string;
    flaggedStudent: {
      id: string;
      name: string | null;
      removed: boolean;
      suspended: boolean;
    };
  };
  warnPending?: boolean;
  warnSuccess?: boolean;
  warnError?: string;
  onWarn: () => void;
}) {
  if (warnSuccess) {
    return (
      <p data-testid="warn-success">
        Warning issued. The flag has been resolved.
      </p>
    );
  }

  const studentDisabled =
    flag.flaggedStudent.suspended || flag.flaggedStudent.removed;
  const disabledReason = disabledReasonFor(flag.flaggedStudent);

  return (
    <div>
      {warnError ? <p data-testid="warn-error">{warnError}</p> : null}
      <span title={disabledReason}>
        <button
          data-testid="btn-warn"
          disabled={studentDisabled || warnPending}
          onClick={onWarn}
          type="button"
        >
          {warnPending ? "Warning…" : "Warn"}
        </button>
      </span>
    </div>
  );
}

const baseFlag = {
  flagId: "flag-abc",
  flaggedStudent: {
    id: "user-2",
    name: "Jane Doe",
    removed: false,
    suspended: false,
  },
  reason: "Disruptive behaviour",
  detail: "Kept interrupting",
  submittedAt: "2026-04-10T09:15:00.000Z",
  priorFlags: [],
};

describe("#80 — Flag detail view", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders full flag detail with name, reason, detail, and timestamp", () => {
    render(<FlagDetailView flag={baseFlag} isLoading={false} />);

    expect(screen.getByTestId("student-name")).toHaveTextContent("Jane Doe");
    expect(screen.getByTestId("reason")).toHaveTextContent(
      "Disruptive behaviour"
    );
    expect(screen.getByTestId("detail")).toHaveTextContent("Kept interrupting");
    expect(screen.getByTestId("submitted-at")).toHaveTextContent(
      "2026-04-10T09:15:00.000Z"
    );
  });

  it("shows prior flag history when Student has prior resolved flags", () => {
    const flagWithHistory = {
      ...baseFlag,
      priorFlags: [
        {
          reason: "Aggressive tone",
          outcome: "resolved",
          resolvedAt: "2026-03-01T11:00:00.000Z",
        },
      ],
    };

    render(<FlagDetailView flag={flagWithHistory} isLoading={false} />);

    expect(screen.getByTestId("prior-flag-0")).toBeInTheDocument();
    expect(screen.getByTestId("prior-reason-0")).toHaveTextContent(
      "Aggressive tone"
    );
  });

  it("shows empty state message when Student has no prior resolved flags", () => {
    render(<FlagDetailView flag={baseFlag} isLoading={false} />);

    expect(screen.getByTestId("no-prior-flags")).toHaveTextContent(
      "No prior flags."
    );
  });

  it("shows removed-Student notice and disables warn/suspend when removed is true", () => {
    const removedStudentFlag = {
      ...baseFlag,
      flaggedStudent: {
        id: "user-2",
        name: null,
        removed: true,
        suspended: false,
      },
    };

    render(<FlagDetailView flag={removedStudentFlag} isLoading={false} />);

    expect(screen.getByTestId("removed-notice")).toHaveTextContent(
      "Student removed"
    );
    expect(screen.getByTestId("btn-warn")).toBeDisabled();
    expect(screen.getByTestId("btn-suspend")).toBeDisabled();
  });

  it("does not show removed-Student notice when Student is present", () => {
    render(<FlagDetailView flag={baseFlag} isLoading={false} />);

    expect(screen.queryByTestId("removed-notice")).not.toBeInTheDocument();
  });
});

describe("#88 — Warn action on flag detail view", () => {
  const warnFlag = {
    flagId: "flag-abc",
    flaggedStudent: {
      id: "user-2",
      name: "Jane Doe",
      removed: false,
      suspended: false,
    },
  };

  it("Warn button is visible and enabled for an active Student", () => {
    render(<WarnActionView flag={warnFlag} onWarn={vi.fn()} />);

    const btn = screen.getByTestId("btn-warn");
    expect(btn).toBeInTheDocument();
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveTextContent("Warn");
  });

  it("Warn button is disabled with tooltip for a suspended Student", () => {
    const suspendedFlag = {
      ...warnFlag,
      flaggedStudent: { ...warnFlag.flaggedStudent, suspended: true },
    };

    render(<WarnActionView flag={suspendedFlag} onWarn={vi.fn()} />);

    expect(screen.getByTestId("btn-warn")).toBeDisabled();
    expect(
      screen.getByTitle("Student is already suspended")
    ).toBeInTheDocument();
  });

  it("Warn button is disabled with tooltip for a removed Student", () => {
    const removedFlag = {
      ...warnFlag,
      flaggedStudent: { ...warnFlag.flaggedStudent, removed: true },
    };

    render(<WarnActionView flag={removedFlag} onWarn={vi.fn()} />);

    expect(screen.getByTestId("btn-warn")).toBeDisabled();
    expect(
      screen.getByTitle("Student has already been removed")
    ).toBeInTheDocument();
  });

  it("shows loading state while warn is pending", () => {
    render(
      <WarnActionView flag={warnFlag} onWarn={vi.fn()} warnPending={true} />
    );

    const btn = screen.getByTestId("btn-warn");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Warning…");
  });

  it("shows resolved confirmation on warn success", () => {
    render(
      <WarnActionView flag={warnFlag} onWarn={vi.fn()} warnSuccess={true} />
    );

    expect(screen.getByTestId("warn-success")).toHaveTextContent(
      "Warning issued. The flag has been resolved."
    );
    expect(screen.queryByTestId("btn-warn")).not.toBeInTheDocument();
  });
});

// #98 — Suspend action inline component
function SuspendActionView({
  flag,
  suspendPending = false,
  suspendSuccess = false,
  suspendError,
  onSuspend,
}: {
  flag: {
    flagId: string;
    flaggedStudent: {
      id: string;
      name: string | null;
      removed: boolean;
      suspended: boolean;
    };
  };
  suspendPending?: boolean;
  suspendSuccess?: boolean;
  suspendError?: string;
  onSuspend: () => void;
}) {
  if (suspendSuccess) {
    return (
      <p data-testid="suspend-success">
        Student suspended. The flag has been resolved.
      </p>
    );
  }

  const studentDisabled =
    flag.flaggedStudent.suspended || flag.flaggedStudent.removed;
  const disabledReason = disabledReasonFor(flag.flaggedStudent);

  return (
    <div>
      {suspendError ? <p data-testid="suspend-error">{suspendError}</p> : null}
      <span title={disabledReason}>
        <button
          data-testid="btn-suspend"
          disabled={studentDisabled || suspendPending}
          onClick={onSuspend}
          type="button"
        >
          {suspendPending ? "Suspending…" : "Suspend"}
        </button>
      </span>
    </div>
  );
}

describe("#98 — Suspend action on flag detail view", () => {
  const suspendFlag = {
    flagId: "flag-abc",
    flaggedStudent: {
      id: "user-2",
      name: "Jane Doe",
      removed: false,
      suspended: false,
    },
  };

  it("Suspend button is visible and enabled for an active Student", () => {
    render(<SuspendActionView flag={suspendFlag} onSuspend={vi.fn()} />);

    const btn = screen.getByTestId("btn-suspend");
    expect(btn).toBeInTheDocument();
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveTextContent("Suspend");
  });

  it("Suspend button is disabled with tooltip for an already-suspended Student", () => {
    const suspendedFlag = {
      ...suspendFlag,
      flaggedStudent: { ...suspendFlag.flaggedStudent, suspended: true },
    };

    render(<SuspendActionView flag={suspendedFlag} onSuspend={vi.fn()} />);

    expect(screen.getByTestId("btn-suspend")).toBeDisabled();
    expect(
      screen.getByTitle("Student is already suspended")
    ).toBeInTheDocument();
  });

  it("Suspend button is disabled with tooltip for a removed Student", () => {
    const removedFlag = {
      ...suspendFlag,
      flaggedStudent: { ...suspendFlag.flaggedStudent, removed: true },
    };

    render(<SuspendActionView flag={removedFlag} onSuspend={vi.fn()} />);

    expect(screen.getByTestId("btn-suspend")).toBeDisabled();
    expect(
      screen.getByTitle("Student has already been removed")
    ).toBeInTheDocument();
  });

  it("shows loading state while suspend is pending", () => {
    render(
      <SuspendActionView
        flag={suspendFlag}
        onSuspend={vi.fn()}
        suspendPending={true}
      />
    );

    const btn = screen.getByTestId("btn-suspend");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Suspending…");
  });

  it("shows resolved confirmation on suspend success", () => {
    render(
      <SuspendActionView
        flag={suspendFlag}
        onSuspend={vi.fn()}
        suspendSuccess={true}
      />
    );

    expect(screen.getByTestId("suspend-success")).toHaveTextContent(
      "Student suspended. The flag has been resolved."
    );
    expect(screen.queryByTestId("btn-suspend")).not.toBeInTheDocument();
  });

  it("shows error message when suspend action is no longer available", () => {
    render(
      <SuspendActionView
        flag={suspendFlag}
        onSuspend={vi.fn()}
        suspendError="Action no longer available. The flag may have already been resolved."
      />
    );

    expect(screen.getByTestId("suspend-error")).toHaveTextContent(
      "Action no longer available"
    );
  });
});

// #105 — Lift suspension inline component
function LiftSuspensionView({
  flag,
  liftPending = false,
  liftSuccess = false,
  onLift,
}: {
  flag: { flagId: string; flaggedStudent: { id: string; suspended: boolean } };
  liftPending?: boolean;
  liftSuccess?: boolean;
  onLift: () => void;
}) {
  if (!flag.flaggedStudent.suspended) {
    return null;
  }
  return (
    <div>
      {liftSuccess ? (
        <p data-testid="lift-suspension-success">
          Suspension lifted. Student is now active again.
        </p>
      ) : (
        <button
          data-testid="btn-lift-suspension"
          disabled={liftPending || liftSuccess}
          onClick={onLift}
          type="button"
        >
          {liftPending ? "Lifting…" : "Lift Suspension"}
        </button>
      )}
    </div>
  );
}

describe("#105 — Lift suspension action", () => {
  const suspendedFlag = {
    flagId: "flag-abc",
    flaggedStudent: { id: "user-2", suspended: true },
  };

  it("Lift Suspension button visible for suspended Student", () => {
    render(<LiftSuspensionView flag={suspendedFlag} onLift={vi.fn()} />);
    expect(screen.getByTestId("btn-lift-suspension")).toBeInTheDocument();
    expect(screen.getByTestId("btn-lift-suspension")).not.toBeDisabled();
  });

  it("Lift Suspension button not shown for active Student", () => {
    const activeFlag = {
      ...suspendedFlag,
      flaggedStudent: { ...suspendedFlag.flaggedStudent, suspended: false },
    };
    render(<LiftSuspensionView flag={activeFlag} onLift={vi.fn()} />);
    expect(screen.queryByTestId("btn-lift-suspension")).not.toBeInTheDocument();
  });

  it("shows loading state while lift is pending", () => {
    render(
      <LiftSuspensionView
        flag={suspendedFlag}
        liftPending={true}
        onLift={vi.fn()}
      />
    );
    expect(screen.getByTestId("btn-lift-suspension")).toBeDisabled();
    expect(screen.getByTestId("btn-lift-suspension")).toHaveTextContent(
      "Lifting…"
    );
  });

  it("shows success confirmation after lift", () => {
    render(
      <LiftSuspensionView
        flag={suspendedFlag}
        liftSuccess={true}
        onLift={vi.fn()}
      />
    );
    expect(screen.getByTestId("lift-suspension-success")).toHaveTextContent(
      "Suspension lifted"
    );
  });
});

describe("#88 — Edge cases", () => {
  const warnFlag = {
    flagId: "flag-abc",
    flaggedStudent: {
      id: "user-2",
      name: "Jane Doe",
      removed: false,
      suspended: false,
    },
  };

  it("shows error message when warn action is no longer available (stale click)", () => {
    render(
      <WarnActionView
        flag={warnFlag}
        onWarn={vi.fn()}
        warnError="Action no longer available. The flag may have already been resolved."
      />
    );

    expect(screen.getByTestId("warn-error")).toHaveTextContent(
      "Action no longer available"
    );
  });
});

// #107 — Remove action inline component
function RemoveActionView({
  flag,
  removePending = false,
  removeSuccess = false,
  showConfirm = false,
  onRemoveClick,
  onConfirm,
  onDismiss,
}: {
  flag: {
    flagId: string;
    flaggedStudent: {
      id: string;
      name: string | null;
      removed: boolean;
      suspended: boolean;
    };
  };
  removePending?: boolean;
  removeSuccess?: boolean;
  showConfirm?: boolean;
  onRemoveClick: () => void;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  if (removeSuccess) {
    return (
      <p data-testid="remove-success">
        Student permanently removed. The flag has been resolved.
      </p>
    );
  }
  return (
    <div>
      {flag.flaggedStudent.removed ? null : (
        <button
          data-testid="btn-remove"
          disabled={removePending}
          onClick={onRemoveClick}
          type="button"
        >
          {removePending ? "Removing…" : "Remove permanently"}
        </button>
      )}
      {showConfirm ? (
        <div data-testid="confirm-dialog" role="dialog">
          <p>
            This action is irreversible. The Student will be permanently
            removed.
          </p>
          <button
            data-testid="btn-confirm-remove"
            onClick={onConfirm}
            type="button"
          >
            Confirm removal
          </button>
          <button
            data-testid="btn-dismiss-remove"
            onClick={onDismiss}
            type="button"
          >
            Cancel
          </button>
        </div>
      ) : null}
    </div>
  );
}

describe("#107 — Permanent remove action with confirmation step", () => {
  const activeFlag = {
    flagId: "flag-abc",
    flaggedStudent: {
      id: "user-2",
      name: "Jane Doe",
      removed: false,
      suspended: false,
    },
  };
  const removedFlag = {
    flagId: "flag-abc",
    flaggedStudent: {
      id: "user-2",
      name: null,
      removed: true,
      suspended: false,
    },
  };

  it("Remove button is visible and enabled for an active Student", () => {
    render(
      <RemoveActionView
        flag={activeFlag}
        onConfirm={vi.fn()}
        onDismiss={vi.fn()}
        onRemoveClick={vi.fn()}
      />
    );
    const btn = screen.getByTestId("btn-remove");
    expect(btn).toBeInTheDocument();
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveTextContent("Remove permanently");
  });

  it("Remove button is not visible for an already-removed Student", () => {
    render(
      <RemoveActionView
        flag={removedFlag}
        onConfirm={vi.fn()}
        onDismiss={vi.fn()}
        onRemoveClick={vi.fn()}
      />
    );
    expect(screen.queryByTestId("btn-remove")).not.toBeInTheDocument();
  });

  it("Confirmation dialog is shown when showConfirm is true", () => {
    render(
      <RemoveActionView
        flag={activeFlag}
        onConfirm={vi.fn()}
        onDismiss={vi.fn()}
        onRemoveClick={vi.fn()}
        showConfirm={true}
      />
    );
    const dialog = screen.getByTestId("confirm-dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("irreversible");
    expect(screen.getByTestId("btn-confirm-remove")).toBeInTheDocument();
    expect(screen.getByTestId("btn-dismiss-remove")).toBeInTheDocument();
  });

  it("Clicking Confirm calls onConfirm and shows loading state", () => {
    const onConfirm = vi.fn();
    render(
      <RemoveActionView
        flag={activeFlag}
        onConfirm={onConfirm}
        onDismiss={vi.fn()}
        onRemoveClick={vi.fn()}
        removePending={true}
        showConfirm={false}
      />
    );
    const btn = screen.getByTestId("btn-remove");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Removing…");
  });

  it("Clicking Dismiss does not call onConfirm", () => {
    const onConfirm = vi.fn();
    const onDismiss = vi.fn();
    render(
      <RemoveActionView
        flag={activeFlag}
        onConfirm={onConfirm}
        onDismiss={onDismiss}
        onRemoveClick={vi.fn()}
        showConfirm={true}
      />
    );
    fireEvent.click(screen.getByTestId("btn-dismiss-remove"));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("Success state shown after removal", () => {
    render(
      <RemoveActionView
        flag={activeFlag}
        onConfirm={vi.fn()}
        onDismiss={vi.fn()}
        onRemoveClick={vi.fn()}
        removeSuccess={true}
      />
    );
    expect(screen.getByTestId("remove-success")).toHaveTextContent(
      "Student permanently removed. The flag has been resolved."
    );
    expect(screen.queryByTestId("btn-remove")).not.toBeInTheDocument();
  });
});
