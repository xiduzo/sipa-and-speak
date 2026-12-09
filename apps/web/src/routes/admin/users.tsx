import { createFileRoute } from "@tanstack/react-router";

import { UsersPage } from "@/admin";

export const Route = createFileRoute("/admin/users")({
  component: UsersPage,
});
