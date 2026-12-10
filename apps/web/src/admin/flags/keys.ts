// Cache keys for the flags (reports) admin area. Every cache invalidation for
// this area goes through here, so a new query cannot be forgotten.
import { useQueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

/**
 * Invalidation helpers for one flag. `afterResolution` covers actions that
 * close the flag (warn, suspend, remove): the detail and the open queue (which
 * also feeds the sidebar badge). `afterStatusChange` covers actions that only
 * change the flagged student (lift suspension): the detail alone.
 */
export function useFlagInvalidation(flagId: string) {
  const queryClient = useQueryClient();
  const detail = () =>
    queryClient.invalidateQueries(
      trpc.moderation.getFlagDetail.queryOptions({ flagId })
    );
  return {
    afterResolution: () => {
      detail();
      queryClient.invalidateQueries(
        trpc.moderation.listOpenFlags.queryOptions()
      );
    },
    afterStatusChange: detail,
  };
}
