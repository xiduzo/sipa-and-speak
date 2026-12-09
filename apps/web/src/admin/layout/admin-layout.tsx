import { Outlet } from "@tanstack/react-router";

import { AdminShell } from "./admin-shell";

/** Layout of every /admin page: the console shell around the child route. */
export function AdminLayout() {
  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
}
