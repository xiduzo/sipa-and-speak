import { createFileRoute } from "@tanstack/react-router";

import { DeleteAccountPage } from "@/public-site";

export const Route = createFileRoute("/delete-account")({
  component: DeleteAccountPage,
});
