// Public surface of the Identity & Onboarding context (ADR-0005).
export { alumniAdminRouter } from "./alumni-admin";
export { ensureModeratorRoles } from "./moderator-roles";
export { profileRouter } from "./profile";
export {
  getDiscoverableProfiles,
  getLanguagesForUsers,
  getMatchingProfiles,
  type MatchingProfile,
  type UserLanguages,
} from "./queries";
export {
  createRetentionJobHandlers,
  INACTIVE_AFTER_DAYS,
  PURGE_AFTER_DELETION_DAYS,
  type RetentionDeps,
  type RetentionMode,
  type RetentionReport,
  runRetention,
  selectAccountsDueForPurge,
  selectInactiveAccounts,
} from "./retention";
