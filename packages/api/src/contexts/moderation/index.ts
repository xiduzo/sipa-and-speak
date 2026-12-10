// Public surface of the Trust & Moderation context (ADR-0005).
export { addEmailToBlocklist, isEmailBlocklisted } from "./blocklist";
export { moderationSubscribers } from "./handlers";
export { moderationRouter } from "./moderation";
export { getPublicCommentsForUser, type PublicStudentComment } from "./queries";
export { commentsPurger } from "./retention";
