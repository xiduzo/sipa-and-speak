// #80 — Moderator flag detail view
// #88 — Warn action with loading/success states
// #98 — Suspend action with loading/success states
// #107 — Permanent remove action with confirmation step
// TODO: Tighten auth guard to Moderator role once role field is added to user schema

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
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
  const { data: flag, isLoading } = useQuery(
    trpc.moderation.getFlagDetail.queryOptions({ flagId })
  );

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

  const warnError = warnMutation.isError
    ? "Action no longer available. The flag may have already been resolved."
    : undefined;

  const suspendError = suspendMutation.isError
    ? "Action no longer available. The flag may have already been resolved."
    : undefined;

  if (isLoading) {
    return <p className="text-muted-foreground p-6">Loading flag detail…</p>;
  }

  if (!flag) {
    return <p className="text-destructive p-6">Flag not found.</p>;
  }

  if (warnMutation.isSuccess) {
    return (
      <div className="max-w-2xl space-y-4 p-6">
        <Link
          className="text-muted-foreground text-sm hover:underline"
          to="/moderator/flags"
        >
          ← Back to queue
        </Link>
        <div
          className="rounded-md border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-700"
          data-testid="warn-success"
        >
          Warning issued. The flag has been resolved.
        </div>
      </div>
    );
  }

  if (suspendMutation.isSuccess) {
    return (
      <div className="max-w-2xl space-y-4 p-6">
        <Link
          className="text-muted-foreground text-sm hover:underline"
          to="/moderator/flags"
        >
          ← Back to queue
        </Link>
        <div
          className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-700"
          data-testid="suspend-success"
        >
          Student suspended. The flag has been resolved.
        </div>
      </div>
    );
  }

  if (removeMutation.isSuccess) {
    return (
      <div className="max-w-2xl space-y-4 p-6">
        <Link
          className="text-muted-foreground text-sm hover:underline"
          to="/moderator/flags"
        >
          ← Back to queue
        </Link>
        <div
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
          data-testid="remove-success"
        >
          Student permanently removed. The flag has been resolved.
        </div>
      </div>
    );
  }

  const studentDisabled =
    flag.flaggedStudent.suspended || flag.flaggedStudent.removed;
  const disabledReason = flag.flaggedStudent.removed
    ? "Student has already been removed"
    : flag.flaggedStudent.suspended
      ? "Student is already suspended"
      : undefined;

  return (
    <div className="max-w-2xl space-y-6 p-6">
      <Link
        className="text-muted-foreground text-sm hover:underline"
        to="/moderator/flags"
      >
        ← Back to queue
      </Link>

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

      <section className="space-y-2">
        <h2 className="text-muted-foreground text-sm font-medium tracking-wide uppercase">
          Prior flag history
        </h2>
        {flag.priorFlags.length === 0 ? (
          <p className="text-muted-foreground text-sm">No prior flags.</p>
        ) : (
          <ul className="divide-border divide-y rounded-lg border">
            {flag.priorFlags.map((prior, i) => (
              <li className="flex items-start gap-4 p-3 text-sm" key={i}>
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
        )}
      </section>

      {warnError ? (
        <p
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-2 text-sm"
          data-testid="warn-error"
        >
          {warnError}
        </p>
      ) : null}

      {suspendError ? (
        <p
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-2 text-sm"
          data-testid="suspend-error"
        >
          {suspendError}
        </p>
      ) : null}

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
          >
            {liftSuspensionMutation.isPending ? "Lifting…" : "Lift Suspension"}
          </button>
        ) : null}
      </section>

      {showConfirmRemove ? (
        <div
          className="border-destructive/40 bg-destructive/5 space-y-3 rounded-md border p-4"
          data-testid="confirm-dialog"
          role="dialog"
        >
          <p className="text-destructive text-sm font-medium">
            This action is irreversible. The Student will be permanently removed
            and cannot re-register with the same email.
          </p>
          <div className="flex gap-2">
            <button
              className="bg-destructive text-destructive-foreground rounded-md px-4 py-2 text-sm font-medium"
              data-testid="btn-confirm-remove"
              onClick={() => {
                setShowConfirmRemove(false);
                removeMutation.mutate({ flagId });
              }}
            >
              Confirm removal
            </button>
            <button
              className="rounded-md border px-4 py-2 text-sm font-medium"
              data-testid="btn-dismiss-remove"
              onClick={() => setShowConfirmRemove(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
