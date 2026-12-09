// Cache keys for the alumni registry admin area. Every cache invalidation for
// this area goes through here, so a new query cannot be forgotten.
import { useQueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

/** Refetch the alumni registry after an add or remove. */
export function useAlumniInvalidation() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries(trpc.adminAlumni.findAll.queryOptions());
}
