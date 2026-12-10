import { createFileRoute } from "@tanstack/react-router";

import { FlagDetailPage } from "@/admin";

export const Route = createFileRoute("/admin/flags/$flagId")({
  component: RouteComponent,
});

function RouteComponent() {
  const { flagId } = Route.useParams();
  return <FlagDetailPage flagId={flagId} />;
}
