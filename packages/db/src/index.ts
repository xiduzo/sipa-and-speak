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

/**
 * Build a Drizzle client from a connection string or an existing pool. Reads
 * no environment: the caller (apps/server's composition root, a script, a
 * test) decides where the database is.
 */
export function createDb(source: string | Pool): Db {
  return typeof source === "string"
    ? drizzle(source, { schema })
    : drizzle(source, { schema });
}

let configured: Db | undefined;
let builtFromFallback = false;

/**
 * Install the process-wide client. apps/server's composition root calls this
 * once, before it serves a request or runs a job, so every package that still
 * imports `db` shares the one pool it built.
 */
export function configureDb(database: Db): void {
  if (builtFromFallback) {
    console.warn(
      "[db] configureDb() after the client was already used — something touched `db` before the composition root ran; that early client keeps its own pool"
    );
  }
  configured = database;
}

/**
 * The process-wide client. Built on first use from `DATABASE_URL` when no
 * composition root configured one (one-off scripts such as the venue seed).
 * Nothing is read or connected at import time.
 */
export function getDb(): Db {
  if (!configured) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        "[db] no database configured: call configureDb() in the composition root or set DATABASE_URL"
      );
    }
    configured = createDb(url);
    builtFromFallback = true;
  }
  return configured;
}

/**
 * Lazy handle on `getDb()`, kept so the contexts' existing `import { db }`
 * keeps working while they still use a module-level client (see the "known
 * gap" note in docs/CONTEXT.md). Every property access resolves against the
 * configured client at call time, never at import time.
 */
export const db: Db = new Proxy({} as Db, {
  get(_target, property) {
    const real = getDb();
    const value: unknown = Reflect.get(real, property, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, property) {
    return Reflect.has(getDb(), property);
  },
});
