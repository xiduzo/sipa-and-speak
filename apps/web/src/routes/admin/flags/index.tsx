import { createFileRoute } from "@tanstack/react-router";

import { FlagQueuePage } from "@/admin";

export const Route = createFileRoute("/admin/flags/")({
  component: FlagQueuePage,
});
