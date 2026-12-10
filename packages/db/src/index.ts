import { env } from "@sip-and-speak/env/server";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";

// The full schema builds the client (relations need every table), but the root
// entry exports NO tables: each table is imported from its owner's subpath
// (`@sip-and-speak/db/schema/<context>`), so the dependency-cruiser rule
// `api-context-owns-its-tables` sees every table import (ADR-0005).
// scripts/check-arch.sh fails if this file re-exports the schema.
import * as schema from "./schema";

export type Schema = typeof schema;
export type Db = NodePgDatabase<Schema>;

export function createDb(pool?: Pool): Db {
  return pool
    ? drizzle(pool, { schema })
    : drizzle(env.DATABASE_URL, { schema });
}

export const db: Db = createDb();
