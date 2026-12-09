// #78 — Moderator flag queue: list all open flags sorted oldest first

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { trpc } from "@/shared/trpc";

export function FlagQueuePage() {
  const {
    data: flags = [],
    status,
    fetchStatus,
  } = useQuery(trpc.moderation.listOpenFlags.queryOptions());

  // Equivalent to react-query's `isLoading`; spelled out because Biome's type
  // inference misreads the destructured flag as always false.
  if (status === "pending" && fetchStatus === "fetching") {
    return <p className="text-muted-foreground p-6">Loading flag queue…</p>;
  }

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Open flags</h1>
      {flags.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-testid="empty-queue">
          No open flags. All caught up!
        </p>
      ) : (
        <ul className="divide-border divide-y rounded-lg border">
          {flags.map((flag) => (
            <li key={flag.flagId}>
              <Link
                className="hover:bg-muted/50 flex items-start gap-4 p-4 transition-colors"
                params={{ flagId: flag.flagId }}
                to="/admin/flags/$flagId"
              >
                <div className="flex-1 space-y-1">
                  <p className="font-medium">
                    {flag.flaggedStudent.name ?? "Removed student"}
                  </p>
                  <p className="text-muted-foreground text-sm">{flag.reason}</p>
                </div>
                <time className="text-muted-foreground text-xs whitespace-nowrap">
                  {new Date(flag.submittedAt).toLocaleString()}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
