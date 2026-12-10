import { createFileRoute } from "@tanstack/react-router";

import { ReportsPage } from "@/admin";

export const Route = createFileRoute("/admin/reports")({
  component: ReportsPage,
});
