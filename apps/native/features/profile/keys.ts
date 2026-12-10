/**
 * Which cached queries a profile change touches. A profile edit (languages,
 * interests, photo, name) changes what every other list shows — matches,
 * suggestions, starters, chats — so it refetches everything.
 */
import type { QueryClient } from "@tanstack/react-query";

export function invalidateProfile(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries();
}
