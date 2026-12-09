import { createFileRoute, redirect } from "@tanstack/react-router";

// The flag queue moved to /admin/flags. Keep old bookmarks working.
export const Route = createFileRoute("/moderator/flags/")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/flags", replace: true });
  },
});
