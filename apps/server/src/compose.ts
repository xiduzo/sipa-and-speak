/**
 * Composition root (target architecture, Move 5). The ONLY place that reads
 * the server env and builds the infrastructure: env → pg pool → db client →
 * token store → (api) Hono app / (worker) pg-boss, event bus, job handlers.
 * Packages receive what they need as arguments.
 *
 * Remaining import-time reads are listed in docs/CONTEXT.md ("Composition
 * root — known gaps"): packages/auth still builds Better-Auth from env when it
 * is imported, and the contexts reach the client through the lazy
 * `@sip-and-speak/db` `db` handle, which resolves to the client configured
 * here.
 */

import { createWorkerWiring } from "@sip-and-speak/api/composition/worker";
import { ensureModeratorRoles } from "@sip-and-speak/api/contexts/identity";
import { createPgBossQueue } from "@sip-and-speak/api/jobs/pg-boss";
import { createEventBus } from "@sip-and-speak/api/outbox/bus";
import type { Db } from "@sip-and-speak/db";
import { configureDb, createDb } from "@sip-and-speak/db";
import { env } from "@sip-and-speak/env/server";
import {
  DbTokenStore,
  notificationSubscribers,
  setTokenStore,
} from "@sip-and-speak/notifications";
import type { Hono } from "hono";
import pg from "pg";
import { PgBoss } from "pg-boss";
import { createApiApp } from "./api";
import type { WorkerHandle } from "./worker";
import { startWorker } from "./worker";

export type Role = (typeof env)["ROLE"];

export interface Core {
  close: () => Promise<void>;
  db: Db;
  env: typeof env;
}

/** pg-boss keeps its tables in their own schema, next to the app tables. */
const PG_BOSS_SCHEMA = "pgboss";

function moderatorEmailList(raw: string): string[] {
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** Env → pool → db, installed for every package that uses `db`. */
export function composeCore(): Core {
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
  const db = createDb(pool);
  configureDb(db);
  setTokenStore(new DbTokenStore(db));
  return {
    env,
    db,
    close: () => pool.end(),
  };
}

/**
 * MODERATOR_EMAILS bootstrap: promote those users to `role = moderator`.
 * Idempotent and never demotes; both roles run it at startup. A failure is
 * logged, not fatal — existing moderators keep their role.
 */
export async function bootstrapModerators(core: Core): Promise<void> {
  try {
    await ensureModeratorRoles(moderatorEmailList(core.env.MODERATOR_EMAILS));
  } catch (err) {
    console.error("[moderators] bootstrap failed", err);
  }
}

export function composeApi(core: Core): Hono {
  const moderators = new Set(moderatorEmailList(core.env.MODERATOR_EMAILS));
  return createApiApp({
    corsOrigin: core.env.CORS_ORIGIN,
    isModeratorEmail: (email) => moderators.has(email.trim().toLowerCase()),
  });
}

export async function composeWorker(core: Core): Promise<WorkerHandle> {
  const boss = new PgBoss({
    connectionString: core.env.DATABASE_URL,
    schema: PG_BOSS_SCHEMA,
  });
  boss.on("error", (err) => console.error("[pg-boss]", err));
  await boss.start();

  const wiring = createWorkerWiring({
    db: core.db,
    jobs: createPgBossQueue(boss),
    retentionMode: core.env.RETENTION_MODE,
  });
  console.info("[worker] retention mode", core.env.RETENTION_MODE);

  return startWorker({
    boss,
    // Context cascades and job schedulers first, pushes last (ADR-0005).
    bus: createEventBus([...wiring.subscribers, ...notificationSubscribers]),
    connectionString: core.env.DATABASE_URL,
    db: core.db,
    jobHandlers: wiring.jobHandlers,
  });
}
