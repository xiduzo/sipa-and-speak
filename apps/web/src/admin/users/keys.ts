// Cache keys for the users admin area. Every cache invalidation for this area
// goes through here, so a new query cannot be forgotten.
import { useQueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

/** Refetch the moderated user list after a suspend, lift or remove. */
export function useUsersInvalidation() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries(trpc.moderation.listUsers.queryOptions());
}
