import { createFileRoute } from "@tanstack/react-router";

import { ChildSafetyPage } from "@/public-site";

export const Route = createFileRoute("/child-safety")({
  component: ChildSafetyPage,
});
