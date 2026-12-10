/**
 * Which cached queries an onboarding change touches. Saving the wizard
 * creates the profile every other screen reads, so it refetches everything.
 */
import type { QueryClient } from "@tanstack/react-query";

export function invalidateOnboarding(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries();
}
