// Cache keys for the locations (venues) admin area. Every cache invalidation
// for this area goes through here, so a new query cannot be forgotten.
import { useQueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

/** Refetch the admin venue list after a create, edit or (de)activation. */
export function useVenueListInvalidation() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries(trpc.adminVenue.findAll.queryOptions());
}
