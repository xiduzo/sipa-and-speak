/**
 * Which cached queries a meetup change touches. Mutations and foreground
 * pushes call these helpers; nothing else in the app calls
 * `invalidateQueries` for meetup data.
 */
import type { QueryClient } from "@tanstack/react-query";

import { trpc } from "@/shared/trpc";

/** Confirmed meetups: the Meetups tab, the home hero, locked chats. */
export function invalidateConfirmedMeetups(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: trpc.meetup.getConfirmed.queryOptions().queryKey,
  });
}

/** My proposals that still wait for an answer. */
export function invalidatePendingMeetups(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: trpc.meetup.list.queryOptions({ status: "pending" }).queryKey,
  });
}

/** A meetup changed state: the confirmed and pending lists. */
export function invalidateMeetupLists(queryClient: QueryClient): void {
  invalidateConfirmedMeetups(queryClient);
  invalidatePendingMeetups(queryClient);
}

/** A proposal was sent: my pending list + the match card that shows it. */
export function invalidateProposalSent(queryClient: QueryClient): void {
  invalidatePendingMeetups(queryClient);
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getMyMatches.queryOptions().queryKey,
  });
}

/**
 * A proposal was answered (accepted, countered, declined): incoming and
 * pending lists, the badge count, and the match cards.
 */
export function invalidateProposalAnswered(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: trpc.meetup.getPendingIncoming.queryOptions().queryKey,
  });
  invalidatePendingMeetups(queryClient);
  void queryClient.invalidateQueries({
    queryKey: trpc.meetup.pendingCount.queryOptions().queryKey,
  });
  void queryClient.invalidateQueries({
    queryKey: trpc.matching.getMyMatches.queryOptions().queryKey,
  });
}

/** Everything a meetup change can touch. Foreground pushes use this. */
export function invalidateMeetups(queryClient: QueryClient): void {
  invalidateConfirmedMeetups(queryClient);
  invalidateProposalAnswered(queryClient);
}
