import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/public-site";

export const Route = createFileRoute("/")({
  component: HomePage,
});
