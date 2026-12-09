/**
 * Process entry point. One image, two roles (docs/runbooks/deploy-roles.md):
 *
 *   ROLE=api     (default) Hono: auth gate, Better-Auth, tRPC. No relay, no jobs.
 *   ROLE=worker  outbox relay + pg-boss job workers and schedules.
 *   ROLE=all     both in one process — local development only.
 *
 * Migrations are NOT run here: deploys run `bun run apps/server/src/migrate.ts`
 * once before the roles start.
 */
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
  if (role === "all" && core.env.NODE_ENV === "production") {
    throw new Error("ROLE=all is for local development; run api and worker");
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
