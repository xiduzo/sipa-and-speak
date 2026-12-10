import { createFileRoute } from "@tanstack/react-router";

import { CheckoutSuccessPage } from "@/public-site";

export const Route = createFileRoute("/success")({
  component: RouteComponent,
  validateSearch: (search): { checkout_id?: string } => ({
    checkout_id:
      typeof search.checkout_id === "string" ? search.checkout_id : undefined,
  }),
});

function RouteComponent() {
  const { checkout_id } = Route.useSearch();
  return <CheckoutSuccessPage checkoutId={checkout_id} />;
}
