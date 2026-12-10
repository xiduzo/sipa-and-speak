// Admin — full report log. Every report ever filed against a student, open and
// resolved, newest first. Open reports link to the existing moderator detail
// view where they can be warned/suspended/removed. Guarded server-side by
// moderatorProcedure; beforeLoad here only requires a session.

import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { PageHeader } from "@/components/page-header";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/admin/reports")({
  component: AdminReportsScreen,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      redirect({ to: "/login", throw: true });
    }
    return { session };
  },
});

const REASON_LABELS: Record<string, string> = {
  OFFENSIVE_LANGUAGE: "Offensive language",
  HARASSMENT: "Harassment",
  SPAM: "Spam",
  INAPPROPRIATE_BEHAVIOR: "Inappropriate behaviour",
  OTHER: "Other",
};

function reasonLabel(reason: string): string {
  return REASON_LABELS[reason] ?? reason;
}

function AdminReportsScreen() {
  const {
    data: reports = [],
    status,
    fetchStatus,
  } = useQuery(trpc.moderation.listAllFlags.queryOptions());

  // Equivalent to react-query's `isLoading`; spelled out because Biome's type
  // inference misreads the destructured flag as always false.
  if (status === "pending" && fetchStatus === "fetching") {
    return <p className="text-muted-foreground p-6">Loading reports…</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6 sm:p-8">
      <PageHeader
        description="Every report filed against a student, open and resolved — newest first."
        eyebrow="back of house"
        title="Reports"
      />

      {reports.length === 0 ? (
        <p
          className="text-muted-foreground py-16 text-center"
          data-testid="empty-reports"
        >
          No reports have been filed.
        </p>
      ) : (
        <ul
          className="divide-border divide-y rounded-lg border"
          data-testid="reports-list"
        >
          {reports.map((report) => {
            const isOpen = report.status === "open";
            const body = (
              <div className="flex items-start gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {report.targetName ?? "Removed student"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        isOpen
                          ? "bg-amber-500/10 text-amber-600"
                          : "bg-muted text-muted-foreground"
                      }`}
                      data-testid="report-status"
                    >
                      {isOpen
                        ? "open"
                        : `resolved${report.outcome ? ` · ${report.outcome}` : ""}`}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {reasonLabel(report.reason)}
                    {" · reported by "}
                    {report.reporterName ?? "deleted user"}
                  </p>
                  {report.detail ? (
                    <p className="text-foreground/80 line-clamp-2 text-sm">
                      {report.detail}
                    </p>
                  ) : null}
                </div>
                <time className="text-muted-foreground text-xs whitespace-nowrap">
                  {new Date(report.createdAt).toLocaleString()}
                </time>
              </div>
            );

            return (
              <li data-testid="report-row" key={report.id}>
                {isOpen ? (
                  <Link
                    className="hover:bg-muted/50 block transition-colors"
                    params={{ flagId: report.id }}
                    to="/moderator/flags/$flagId"
                  >
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
