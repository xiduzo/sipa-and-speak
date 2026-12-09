import { createFileRoute } from "@tanstack/react-router";

import { AdminHomePage } from "@/admin";

export const Route = createFileRoute("/admin/")({
  component: AdminHomePage,
});
