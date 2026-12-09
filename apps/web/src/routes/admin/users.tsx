// Admin — user moderation. Lists active students with their moderation status
// and open-report count, and lets a moderator suspend (block), lift, or
// permanently remove an account. All mutations are guarded server-side by
// moderatorProcedure; the beforeLoad here only requires a session.

import { Button } from "@sip-and-speak/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/admin/users")({
  component: AdminUsersScreen,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

type StudentStatus = "active" | "suspended" | "removed";

interface AdminUser {
  email: string;
  id: string;
  name: string;
  openFlagCount: number;
  studentStatus: StudentStatus;
}

const STATUS_STYLES: Record<StudentStatus, string> = {
  active: "bg-green-500/10 text-green-600",
  suspended: "bg-amber-500/10 text-amber-600",
  removed: "bg-destructive/10 text-destructive",
};

interface PendingAction {
  type: "suspend" | "remove";
  user: AdminUser;
}

function useUsersInvalidation() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries(trpc.moderation.listUsers.queryOptions());
}

function ConfirmDialog({
  action,
  onClose,
}: {
  action: PendingAction;
  onClose: () => void;
}) {
  const invalidate = useUsersInvalidation();

  const suspendMutation = useMutation(
    trpc.moderation.suspendUser.mutationOptions({
      onSuccess: () => {
        toast.success(`"${action.user.name}" has been suspended`);
        invalidate();
        onClose();
      },
      onError: (err) => {
        toast.error(err.message);
        onClose();
      },
    })
  );

  const removeMutation = useMutation(
    trpc.moderation.removeUser.mutationOptions({
      onSuccess: () => {
        toast.success(`"${action.user.name}" has been removed`);
        invalidate();
        onClose();
      },
      onError: (err) => {
        toast.error(err.message);
        onClose();
      },
    })
  );

  const isSuspend = action.type === "suspend";
  const isPending = suspendMutation.isPending || removeMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-6 shadow-xl">
        <h2 className="text-foreground mb-2 text-xl font-semibold">
          {isSuspend ? "Suspend student?" : "Remove student?"}
        </h2>
        <p className="text-muted-foreground mb-4">
          {isSuspend ? (
            <>
              "{action.user.name}" will be blocked from matching and messaging,
              and their active meetups will be cancelled. You can lift this
              later.
            </>
          ) : (
            <>
              "{action.user.name}" will be permanently removed and their email
              blocked from re-registering. This cannot be undone.
            </>
          )}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button disabled={isPending} onClick={onClose} variant="outline">
            Cancel
          </Button>
          <Button
            data-testid="confirm-user-action-btn"
            disabled={isPending}
            onClick={() =>
              isSuspend
                ? suspendMutation.mutate({ targetId: action.user.id })
                : removeMutation.mutate({ targetId: action.user.id })
            }
            variant="destructive"
          >
            {isSuspend ? "Suspend" : "Remove"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function UserRow({
  user,
  onAction,
}: {
  user: AdminUser;
  onAction: (action: PendingAction) => void;
}) {
  const invalidate = useUsersInvalidation();

  const liftMutation = useMutation(
    trpc.moderation.liftSuspension.mutationOptions({
      onSuccess: () => {
        toast.success(`"${user.name}"'s suspension has been lifted`);
        invalidate();
      },
      onError: (err) => toast.error(err.message),
    })
  );

  return (
    <div
      className="bg-card border-border flex items-start justify-between gap-4 rounded-2xl border p-4"
      data-testid="user-row"
    >
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="text-foreground truncate font-semibold">
            {user.name}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[user.studentStatus]}`}
            data-testid="user-status"
          >
            {user.studentStatus}
          </span>
          {user.openFlagCount > 0 && (
            <span
              className="bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs"
              data-testid="user-open-flags"
            >
              {user.openFlagCount} open{" "}
              {user.openFlagCount === 1 ? "report" : "reports"}
            </span>
          )}
        </div>
        <p className="text-muted-foreground truncate text-sm">{user.email}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {user.studentStatus === "active" && (
          <Button
            data-testid="user-suspend-btn"
            onClick={() => onAction({ user, type: "suspend" })}
            size="sm"
            variant="outline"
          >
            Suspend
          </Button>
        )}
        {user.studentStatus === "suspended" && (
          <Button
            data-testid="user-lift-btn"
            disabled={liftMutation.isPending}
            onClick={() => liftMutation.mutate({ targetId: user.id })}
            size="sm"
            variant="outline"
          >
            Lift
          </Button>
        )}
        {user.studentStatus !== "removed" && (
          <Button
            data-testid="user-remove-btn"
            onClick={() => onAction({ user, type: "remove" })}
            size="sm"
            variant="destructive"
          >
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}

function AdminUsersScreen() {
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null
  );
  const usersQuery = useQuery(trpc.moderation.listUsers.queryOptions());
  const users = usersQuery.data ?? [];

  return (
    <div className="mx-auto max-w-3xl p-6 sm:p-8">
      <PageHeader
        description="Review students and suspend, lift, or remove accounts."
        eyebrow="back of house"
        title="Users"
      />

      <UsersListState
        isEmpty={users.length === 0}
        isPending={usersQuery.isPending}
      >
        <div className="flex flex-col gap-3" data-testid="users-list">
          {users.map((u) => (
            <UserRow key={u.id} onAction={setPendingAction} user={u} />
          ))}
        </div>
      </UsersListState>

      {pendingAction ? (
        <ConfirmDialog
          action={pendingAction}
          onClose={() => setPendingAction(null)}
        />
      ) : null}
    </div>
  );
}

function UsersListState({
  isPending,
  isEmpty,
  children,
}: {
  isPending: boolean;
  isEmpty: boolean;
  children: ReactNode;
}) {
  if (isPending) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="border-primary h-8 w-8 animate-spin rounded-full border-b-2" />
      </div>
    );
  }
  if (isEmpty) {
    return (
      <p
        className="text-muted-foreground py-16 text-center"
        data-testid="empty-users"
      >
        No users yet.
      </p>
    );
  }
  return children;
}
