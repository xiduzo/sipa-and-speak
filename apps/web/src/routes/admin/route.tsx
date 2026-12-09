import { createFileRoute } from "@tanstack/react-router";

import { AdminLayout, requireModerator } from "@/admin";

// Layout of the admin console. Its guard runs once for every /admin page.
export const Route = createFileRoute("/admin")({
  beforeLoad: requireModerator,
  component: AdminLayout,
});
