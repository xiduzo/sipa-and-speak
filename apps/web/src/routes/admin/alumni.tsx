// Admin — TU/e alumni registry. Emails listed here may register despite not
// matching the TU/e institutional domain. Replaces the previously hardcoded
// list. Guarded server-side by moderatorProcedure; beforeLoad here only
// requires a session.

import { Button } from "@sip-and-speak/ui/components/button";
import { Input } from "@sip-and-speak/ui/components/input";
import { Label } from "@sip-and-speak/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/admin/alumni")({
  component: AdminAlumniScreen,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

function AdminAlumniScreen() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries(trpc.adminAlumni.findAll.queryOptions());

  const alumniQuery = useQuery(trpc.adminAlumni.findAll.queryOptions());
  const entries = alumniQuery.data ?? [];

  const addMutation = useMutation(
    trpc.adminAlumni.add.mutationOptions({
      onSuccess: () => {
        toast.success("Alumni email added");
        setEmail("");
        invalidate();
      },
      onError: (err) => setError(err.message),
    })
  );

  const removeMutation = useMutation(
    trpc.adminAlumni.remove.mutationOptions({
      onSuccess: () => {
        toast.success("Alumni email removed");
        invalidate();
      },
      onError: (err) => toast.error(err.message),
    })
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim();
    if (!trimmed?.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    addMutation.mutate({ email: trimmed });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6 sm:p-8">
      <PageHeader
        description="Emails here may register even without a TU/e institutional address."
        eyebrow="back of house"
        title="Alumni registry"
      />

      <form className="flex items-end gap-2" onSubmit={handleSubmit}>
        <div className="flex flex-1 flex-col gap-1">
          <Label htmlFor="alumni-email">Add email</Label>
          <Input
            data-testid="alumni-email-input"
            disabled={addMutation.isPending}
            id="alumni-email"
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            placeholder="alumnus@gmail.com"
            type="email"
            value={email}
          />
          {error ? (
            <p
              className="text-destructive text-sm"
              data-testid="alumni-email-error"
            >
              {error}
            </p>
          ) : null}
        </div>
        <Button
          data-testid="alumni-add-btn"
          disabled={addMutation.isPending}
          type="submit"
        >
          Add
        </Button>
      </form>

      <AlumniListState
        isEmpty={entries.length === 0}
        isPending={alumniQuery.isPending}
      >
        <ul
          className="divide-border divide-y rounded-lg border"
          data-testid="alumni-list"
        >
          {entries.map((entry) => (
            <li
              className="flex items-center justify-between gap-4 p-4"
              data-testid="alumni-row"
              key={entry.id}
            >
              <span className="text-foreground truncate">{entry.email}</span>
              <Button
                data-testid="alumni-remove-btn"
                disabled={removeMutation.isPending}
                onClick={() => removeMutation.mutate({ id: entry.id })}
                size="sm"
                variant="outline"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </AlumniListState>
    </div>
  );
}

function AlumniListState({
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
        data-testid="empty-alumni"
      >
        No alumni emails yet. Add the first one.
      </p>
    );
  }
  return children;
}
