// Public surface of the Identity & Onboarding context (ADR-0005).
export { alumniAdminRouter } from "./alumni-admin";
export { profileRouter } from "./profile";
export {
  getDiscoverableProfiles,
  getLanguagesForUsers,
  getMatchingProfiles,
  type MatchingProfile,
  type UserLanguages,
} from "./queries";
