import { env } from "@sip-and-speak/env/server";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";

import * as schema from "./schema";

export type Schema = typeof schema;
export type Db = NodePgDatabase<Schema>;

export function createDb(pool?: Pool): Db {
  return pool
    ? drizzle(pool, { schema })
    : drizzle(env.DATABASE_URL, { schema });
}

export const db: Db = createDb();
