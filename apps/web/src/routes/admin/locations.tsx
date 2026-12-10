import { createFileRoute } from "@tanstack/react-router";

import { LocationsPage } from "@/admin";

export const Route = createFileRoute("/admin/locations")({
  component: LocationsPage,
});
