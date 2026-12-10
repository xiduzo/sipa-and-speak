/**
 * Which cached queries a matching change touches. Mutations and foreground
 * pushes call these helpers; nothing else in the app calls
 * `invalidateQueries` for matching data.
 */
import type { QueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

function invalidateMyMatches(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getMyMatches.queryOptions({
      includeWithActiveMeetup: true,
    }).queryKey,
  });
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getMyMatches.queryOptions().queryKey,
  });
}

/** Every match list: my matches, incoming and outgoing requests. */
export function invalidateMatching(queryClient: QueryClient): void {
  invalidateMyMatches(queryClient);
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getIncomingRequests.queryOptions().queryKey,
  });
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getOutgoingRequests.queryOptions().queryKey,
  });
}

/** A request to or from one person changed: my matches + their status. */
export function invalidateMatchWith(
  queryClient: QueryClient,
  candidateUserId: string
): void {
  invalidateMyMatches(queryClient);
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getMatchRequestStatus.queryOptions({
      candidateUserId,
    }).queryKey,
  });
}
