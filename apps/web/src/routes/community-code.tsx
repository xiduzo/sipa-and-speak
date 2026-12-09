import { createFileRoute } from "@tanstack/react-router";

import { CommunityCodePage } from "@/public-site";

export const Route = createFileRoute("/community-code")({
  component: CommunityCodePage,
});
