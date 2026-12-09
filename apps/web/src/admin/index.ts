// Public API of the admin console vertical. Routes under /admin render these
// pages inside AdminLayout, guarded once by requireModerator.
export { AlumniPage } from "./alumni/alumni-page";
export { FlagDetailPage } from "./flags/flag-detail-page";
export { FlagQueuePage } from "./flags/flag-queue-page";
export { requireModerator } from "./guard";
export { AdminLayout } from "./layout/admin-layout";
export { LocationsPage } from "./locations/locations-page";
export { AdminHomePage } from "./overview/admin-home-page";
export { ReportsPage } from "./reports/reports-page";
export { UsersPage } from "./users/users-page";
