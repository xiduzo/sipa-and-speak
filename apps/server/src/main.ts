/**
 * Process entry point. One image, two roles (docs/runbooks/deploy-roles.md):
 *
 *   ROLE=all     (default) both in one process. Safe for a single-service deploy.
 *   ROLE=api     Hono: auth gate, Better-Auth, tRPC. No relay, no jobs.
 *   ROLE=worker  outbox relay + pg-boss job workers and schedules.
 *
 * With MIGRATE_ON_BOOT=true (default) the process applies migrations first.
 * After the split, the deploy runs migrate.ts once and sets it to false.
 */
import { runMigrations } from "@sip-and-speak/db/migrate";
import { serve } from "bun";
import type { Core } from "./compose";
import {
  bootstrapModerators,
  composeApi,
  composeCore,
  composeWorker,
} from "./compose";
import type { WorkerHandle } from "./worker";

interface Running {
  core: Core;
  server: ReturnType<typeof serve> | null;
  worker: WorkerHandle | null;
}

// `bun --hot` re-evaluates this module on every edit while timers and sockets
// of the previous evaluation keep running; stop them first.
const globalRunning = globalThis as typeof globalThis & {
  __sipAndSpeakRunning?: Running;
};

async function stopRunning(running: Running): Promise<void> {
  running.server?.stop();
  await running.worker?.stop();
  await running.core.close();
}

async function main(): Promise<void> {
  const previous = globalRunning.__sipAndSpeakRunning;
  if (previous) {
    globalRunning.__sipAndSpeakRunning = undefined;
    await stopRunning(previous);
  }

  const core = composeCore();
  const role = core.env.ROLE;
  if (core.env.MIGRATE_ON_BOOT) {
    console.info("[server] applying migrations (MIGRATE_ON_BOOT=true)");
    await runMigrations(core.env.DATABASE_URL);
  }
  console.info(`[server] starting role=${role}`);
  await bootstrapModerators(core);

  const running: Running = { core, server: null, worker: null };
  globalRunning.__sipAndSpeakRunning = running;

  if (role === "worker" || role === "all") {
    running.worker = await composeWorker(core);
  }
  if (role === "api" || role === "all") {
    const app = composeApi(core);
    running.server = serve({
      port: Number(process.env.PORT ?? 3000),
      fetch: app.fetch,
    });
    console.info(`[server] api listening on :${running.server.port}`);
  }

  let stopping = false;
  const shutdown = (signal: string): void => {
    if (stopping) {
      return;
    }
    stopping = true;
    console.info(`[server] ${signal}: shutting down`);
    stopRunning(running).then(
      () => process.exit(0),
      (err: unknown) => {
        console.error("[server] shutdown failed", err);
        process.exit(1);
      }
    );
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

await main();
