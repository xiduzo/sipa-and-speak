// Public surface of the Matching context (ADR-0005).
export { isMatchedPair, promoteMatchOnMomentCompleted } from "./match-commands";
export {
  createMatchingRouter,
  type MatchingRouterDeps,
  type MeetupStats,
} from "./matching";
