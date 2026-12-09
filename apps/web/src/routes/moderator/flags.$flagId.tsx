import { createFileRoute, redirect } from "@tanstack/react-router";

// Flag details moved to /admin/flags/$flagId. Keep old links (also in emails)
// working.
export const Route = createFileRoute("/moderator/flags/$flagId")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/admin/flags/$flagId",
      params: { flagId: params.flagId },
      replace: true,
    });
  },
});
