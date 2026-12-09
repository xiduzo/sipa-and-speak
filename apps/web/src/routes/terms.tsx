import { createFileRoute } from "@tanstack/react-router";

import { TermsPage } from "@/public-site";

export const Route = createFileRoute("/terms")({
  component: TermsPage,
});
