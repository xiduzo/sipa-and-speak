/**
 * Programmatic migration runner.
 *
 * `runMigrations(url)` applies the drizzle migrations and seeds the venue
 * catalog when it is empty. Deploys run it ONCE per release, before the api
 * and worker roles start: `bun run apps/server/src/migrate.ts` (see
 * docs/runbooks/deploy-roles.md). Running this file directly does the same:
 *   DATABASE_URL=… bun run packages/db/src/migrate.ts
 */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { createDb } from "./index";
import { seedVenues } from "./seed/venues";

export const MIGRATIONS_FOLDER = new URL("./migrations", import.meta.url)
  .pathname;

export async function runMigrations(databaseUrl: string): Promise<void> {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const database = createDb(pool);
  try {
    console.log("Running database migrations...");
    await migrate(database, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log("Migrations completed successfully");
    await seedVenues(database);
  } finally {
    await pool.end();
  }
}

if (import.meta.main) {
  await import("dotenv/config");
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
}
