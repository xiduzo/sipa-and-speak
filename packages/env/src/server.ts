import "dotenv/config";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    POLAR_ACCESS_TOKEN: z.string().min(1),
    POLAR_SUCCESS_URL: z.url(),
    CORS_ORIGIN: z.url(),
    RESEND_API_KEY: z.string().min(1).optional(),
    RESEND_FROM: z.email().optional(),
    // Comma-separated moderator BOOTSTRAP list. At api and worker startup
    // `ensureModeratorRoles` sets user.role = 'moderator' for these emails
    // (never demotes); authorization reads the role column. The sign-in
    // domain gate also lets these emails through (they may be non-TU/e).
    MODERATOR_EMAILS: z.string().default(""),
    // Process role (apps/server/src/main.ts): `api` serves HTTP, `worker`
    // runs the outbox relay and the pg-boss jobs, `all` = both (dev only).
    // "all" (default) keeps today's single-service deploy working: one process
    // serves the API and runs the relay and jobs. Split into ROLE=api and
    // ROLE=worker services per docs/runbooks/deploy-roles.md.
    ROLE: z.enum(["api", "worker", "all"]).default("all"),
    // Run migrations before the process starts. Turn off once the deploy runs
    // migrate.ts as its own step.
    MIGRATE_ON_BOOT: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    // identity.retention job: `dry-run` only logs what it would delete.
    // Never enforce by default.
    RETENTION_MODE: z.enum(["dry-run", "enforce"]).default("dry-run"),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
