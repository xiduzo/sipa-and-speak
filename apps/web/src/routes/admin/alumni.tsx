import { createFileRoute } from "@tanstack/react-router";

import { AlumniPage } from "@/admin";

export const Route = createFileRoute("/admin/alumni")({
  component: AlumniPage,
});
