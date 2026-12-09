/**
 * One-shot migration step, run ONCE per deploy before the api and worker
 * roles start (docs/runbooks/deploy-roles.md):
 *
 *   bun run apps/server/src/migrate.ts
 *
 * Needs only DATABASE_URL. Applies the drizzle migrations and seeds the venue
 * catalog when it is empty. pg-boss creates and migrates its own `pgboss`
 * schema when the worker starts.
 */
import "dotenv/config";
import { runMigrations } from "@sip-and-speak/db/migrate";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) {
  console.error("DATABASE_URL is required to run migrations");
  process.exit(1);
}

try {
  await runMigrations(DATABASE_URL);
} catch (err) {
  console.error("Migration failed:", err);
  process.exit(1);
}
