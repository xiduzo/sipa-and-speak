// #80 — Moderator flag detail view
// #88 — Warn action with loading/success states
// #98 — Suspend action with loading/success states
// #107 — Permanent remove action with confirmation step
// TODO: Tighten auth guard to Moderator role once role field is added to user schema

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/moderator/flags/$flagId")({
  component: FlagDetailScreen,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

function FlagDetailScreen() {
  const { flagId } = Route.useParams();
  const queryClient = useQueryClient();
  const [showConfirmRemove, setShowConfirmRemove] = useState(false);
  const {
    data: flag,
    status,
    fetchStatus,
  } = useQuery(trpc.moderation.getFlagDetail.queryOptions({ flagId }));

  const warnMutation = useMutation(
    trpc.moderation.warnStudent.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(
          trpc.moderation.getFlagDetail.queryOptions({ flagId })
        );
        queryClient.invalidateQueries(
          trpc.moderation.listOpenFlags.queryOptions()
        );
      },
    })
  );

  const suspendMutation = useMutation(
    trpc.moderation.suspendStudent.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(
          trpc.moderation.getFlagDetail.queryOptions({ flagId })
        );
        queryClient.invalidateQueries(
          trpc.moderation.listOpenFlags.queryOptions()
        );
      },
    })
  );

  const liftSuspensionMutation = useMutation(
    trpc.moderation.liftSuspension.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(
          trpc.moderation.getFlagDetail.queryOptions({ flagId })
        );
      },
    })
  );

  const removeMutation = useMutation(
    trpc.moderation.removeStudent.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(
          trpc.moderation.getFlagDetail.queryOptions({ flagId })
        );
        queryClient.invalidateQueries(
          trpc.moderation.listOpenFlags.queryOptions()
        );
      },
    })
  );

  // `isLoading` from react-query, spelled out so Biome's type inference does
  // not misread the result union as never-loading.
  if (status === "pending" && fetchStatus === "fetching") {
    return <p className="text-muted-foreground p-6">Loading flag detail…</p>;
  }

  if (!flag) {
    return <p className="text-destructive p-6">Flag not found.</p>;
  }

  if (warnMutation.isSuccess) {
    return (
      <ResolvedNotice
        className="rounded-md border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-700"
        testId="warn-success"
      >
        Warning issued. The flag has been resolved.
      </ResolvedNotice>
    );
  }

  if (suspendMutation.isSuccess) {
    return (
      <ResolvedNotice
        className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-700"
        testId="suspend-success"
      >
        Student suspended. The flag has been resolved.
      </ResolvedNotice>
    );
  }

  if (removeMutation.isSuccess) {
    return (
      <ResolvedNotice
        className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        testId="remove-success"
      >
        Student permanently removed. The flag has been resolved.
      </ResolvedNotice>
    );
  }

  const studentDisabled =
    flag.flaggedStudent.suspended || flag.flaggedStudent.removed;
  const disabledReason = disabledReasonFor(flag.flaggedStudent);

  return (
    <div className="max-w-2xl space-y-6 p-6">
      <Link className={BACK_LINK_CLASS} to="/moderator/flags">
        ← Back to queue
      </Link>

      <FlagSummary flag={flag} />

      <section className="space-y-2">
        <h2 className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          Prior flag history
        </h2>
        <PriorFlagHistory priorFlags={flag.priorFlags} />
      </section>

      <ActionUnavailableBanner
        show={warnMutation.isError}
        testId="warn-error"
      />

      <ActionUnavailableBanner
        show={suspendMutation.isError}
        testId="suspend-error"
      />

      {liftSuspensionMutation.isSuccess ? (
        <div
          className="rounded-md border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-700"
          data-testid="lift-suspension-success"
        >
          Suspension lifted. Student is now active again.
        </div>
      ) : null}

      <section className="flex gap-3 pt-2">
        <span title={disabledReason}>
          <button
            className="rounded-md border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="btn-warn"
            disabled={studentDisabled || warnMutation.isPending}
            onClick={() => warnMutation.mutate({ flagId })}
            type="button"
          >
            {warnMutation.isPending ? "Warning…" : "Warn"}
          </button>
        </span>
        <span title={disabledReason}>
          <button
            className="rounded-md border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="btn-suspend"
            disabled={studentDisabled || suspendMutation.isPending}
            onClick={() => suspendMutation.mutate({ flagId })}
            type="button"
          >
            {suspendMutation.isPending ? "Suspending…" : "Suspend"}
          </button>
        </span>
        {flag.flaggedStudent.removed ? null : (
          <button
            className="border-destructive text-destructive rounded-md border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="btn-remove"
            disabled={removeMutation.isPending}
            onClick={() => setShowConfirmRemove(true)}
            type="button"
          >
            {removeMutation.isPending ? "Removing…" : "Remove permanently"}
          </button>
        )}
        {flag.flaggedStudent.suspended ? (
          <button
            className="rounded-md border px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="btn-lift-suspension"
            disabled={
              liftSuspensionMutation.isPending ||
              liftSuspensionMutation.isSuccess
            }
            onClick={() =>
              liftSuspensionMutation.mutate({
                targetId: flag.flaggedStudent.id,
              })
            }
            type="button"
          >
            {liftSuspensionMutation.isPending ? "Lifting…" : "Lift Suspension"}
          </button>
        ) : null}
      </section>

      {showConfirmRemove ? (
        <ConfirmRemoveDialog
          onCancel={() => setShowConfirmRemove(false)}
          onConfirm={() => {
            setShowConfirmRemove(false);
            removeMutation.mutate({ flagId });
          }}
        />
      ) : null}
    </div>
  );
}

const BACK_LINK_CLASS = "text-muted-foreground text-sm hover:underline";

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

function ResolvedNotice({
  className,
  testId,
  children,
}: {
  className: string;
  testId: string;
  children: ReactNode;
}) {
  return (
    <div className="max-w-2xl space-y-4 p-6">
      <Link className={BACK_LINK_CLASS} to="/moderator/flags">
        ← Back to queue
      </Link>
      <div className={className} data-testid={testId}>
        {children}
      </div>
    </div>
  );
}

function ActionUnavailableBanner({
  show,
  testId,
}: {
  show: boolean;
  testId: string;
}) {
  if (!show) {
    return null;
  }
  return (
    <p
      className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-2 text-sm"
      data-testid={testId}
    >
      Action no longer available. The flag may have already been resolved.
    </p>
  );
}

function PriorFlagHistory({
  priorFlags,
}: {
  priorFlags: Array<{
    reason: string;
    outcome: string | null;
    resolvedAt: string;
  }>;
}) {
  if (priorFlags.length === 0) {
    return <p className="text-muted-foreground text-sm">No prior flags.</p>;
  }
  return (
    <ul className="divide-border divide-y rounded-lg border">
      {priorFlags.map((prior) => (
        <li
          className="flex items-start gap-4 p-3 text-sm"
          key={`${prior.resolvedAt}-${prior.reason}`}
        >
          <div className="flex-1 space-y-0.5">
            <p className="font-medium">{prior.reason}</p>
            {prior.outcome ? (
              <p className="text-muted-foreground capitalize">
                Outcome: {prior.outcome}
              </p>
            ) : null}
          </div>
          <time className="text-muted-foreground text-xs whitespace-nowrap">
            {new Date(prior.resolvedAt).toLocaleString()}
          </time>
        </li>
      ))}
    </ul>
  );
}

function FlagSummary({
  flag,
}: {
  flag: {
    flaggedStudent: { name: string | null; removed: boolean };
    reason: string;
    detail: string | null;
    submittedAt: string;
  };
}) {
  return (
    <>
      <section className="space-y-2">
        <h1 className="text-2xl font-semibold">Flag detail</h1>
        {flag.flaggedStudent.removed ? (
          <p className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-2 text-sm">
            Student removed
          </p>
        ) : null}
      </section>

      <section className="space-y-1">
        <h2 className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          Flagged student
        </h2>
        <p className="font-medium">
          {flag.flaggedStudent.name ?? "Removed student"}
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          Reason
        </h2>
        <p>{flag.reason}</p>
        {flag.detail ? (
          <p className="text-muted-foreground text-sm">{flag.detail}</p>
        ) : null}
        <time className="text-muted-foreground text-xs">
          Submitted {new Date(flag.submittedAt).toLocaleString()}
        </time>
      </section>
    </>
  );
}

function ConfirmRemoveDialog({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="border-destructive/40 bg-destructive/5 space-y-3 rounded-md border p-4"
      data-testid="confirm-dialog"
      role="dialog"
    >
      <p className="text-destructive text-sm font-medium">
        This action is irreversible. The Student will be permanently removed and
        cannot re-register with the same email.
      </p>
      <div className="flex gap-2">
        <button
          className="bg-destructive text-destructive-foreground rounded-md px-4 py-2 text-sm font-medium"
          data-testid="btn-confirm-remove"
          onClick={onConfirm}
          type="button"
        >
          Confirm removal
        </button>
        <button
          className="rounded-md border px-4 py-2 text-sm font-medium"
          data-testid="btn-dismiss-remove"
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
