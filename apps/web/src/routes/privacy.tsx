import { createFileRoute } from "@tanstack/react-router";

import { PrivacyPage } from "@/public-site";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
});
