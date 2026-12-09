# Runbook: Deploy the server in two roles (Dokploy)

The server ships as **one Docker image** (`apps/server/Dockerfile`). The `ROLE`
environment variable decides what a container does:

| Role    | `ROLE`             | Runs                                                         | Replicas        |
| ------- | ------------------ | ------------------------------------------------------------ | --------------- |
| all     | `all` (default)    | api + worker in one process. Today's single-service deploy.  | 1               |
| api     | `api`              | Hono: auth gate, Better-Auth, tRPC, CORS. No relay, no jobs. | 1 or more       |
| worker  | `worker`           | Outbox relay + pg-boss job workers and nightly schedules.    | **exactly 1**   |
| migrate | (one-shot command) | Drizzle migrations + venue seed, then exits.                 | once per deploy |

## Step 0: no change is necessary to ship this release

The defaults keep the current single Dokploy service working: `ROLE=all` serves
the API and runs the relay and jobs in one process, and `MIGRATE_ON_BOOT=true`
applies migrations before the process starts. Do the steps below when you want
the split. Change them in this order:

1. Create the `worker` service (step 3) with `ROLE=worker` and `MIGRATE_ON_BOOT=false`.
2. Add the migrate step (step 1).
3. Set `ROLE=api` and `MIGRATE_ON_BOOT=false` on the existing service.

Run more than one `ROLE=all` replica only if you accept that each one runs a
relay: the outbox lease and pg-boss keep that correct, but it wastes work.

> This is the target setup. This document does not change Dokploy. Apply it in
> Dokploy by hand when you roll out this release.

## 1. Migrate (one-shot, every deploy)

Run the image once with this command, then wait for it to exit with code 0:

```bash
bun run src/migrate.ts                       # WORKDIR is /app/apps/server
# same thing from the repository root:
bun run apps/server/src/migrate.ts
```

- Needs only `DATABASE_URL`.
- Applies `packages/db/src/migrations` and seeds the venue catalog when it is
  empty. Safe to run again: applied migrations are skipped.
- pg-boss is not part of this step. The worker creates and upgrades its own
  `pgboss` schema when it starts.
- If it fails, do not start or restart the api and worker services. Fix the
  migration first; the old containers keep running on the old schema.

In Dokploy: a pre-deploy command on the api service, or a separate one-off
service/schedule using the same image, that runs before the api and worker
services redeploy.

## 2. Service `api`

- Image: the server image. Command: default (`bun run src/main.ts`).
- `ROLE=api` (or leave unset).
- Replicas: 1 or more. Exposes port 3000 (`PORT` overrides it); the domain and
  health check stay on this service (`GET /` answers `OK`).

## 3. Service `worker`

- Same image, same default command, `ROLE=worker`.
- Replicas: **exactly 1**. Two workers do not corrupt anything (the outbox
  lease and pg-boss locking protect the rows), but the push-retry dedupe is
  in memory per process, so one worker keeps duplicate pushes to a minimum.
- No domain, no exposed port.
- Shutdown: on `SIGTERM` it stops the outbox relay, lets running jobs finish
  (up to 30 s) and exits. Give the container a stop grace period of at least
  35 s.

## Environment variables

Both roles validate the same server env at startup
(`packages/env/src/server.ts`), so give both services the same set:

| Variable                                  | api          | worker       | Notes                                                                                                                                                                                                                          |
| ----------------------------------------- | ------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                            | yes          | yes          | Also the only variable migrate needs. The worker opens one extra connection for `LISTEN outbox_event` and pg-boss keeps its own small pool. Do not point the worker at PgBouncer in transaction mode (LISTEN needs a session). |
| `ROLE`                                    | `api`        | `worker`     |                                                                                                                                                                                                                                |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`   | yes          | yes          | The worker does not serve auth, but the env is validated as a whole.                                                                                                                                                           |
| `CORS_ORIGIN`                             | yes          | yes          |                                                                                                                                                                                                                                |
| `POLAR_ACCESS_TOKEN`, `POLAR_SUCCESS_URL` | yes          | yes          |                                                                                                                                                                                                                                |
| `RESEND_API_KEY`, `RESEND_FROM`           | yes          | optional     | OTP emails are sent by the api.                                                                                                                                                                                                |
| `MODERATOR_EMAILS`                        | yes          | yes          | Bootstrap only: at startup both roles set `user.role = 'moderator'` for these emails (never demotes). The api also lets them past the TU/e sign-in domain gate.                                                                |
| `RETENTION_MODE`                          | –            | `dry-run`    | `dry-run` (default) only logs what the nightly retention job would delete. Set `enforce` only after reviewing a few dry-run logs.                                                                                              |
| `NODE_ENV`                                | `production` | `production` |                                                                                                                                                                                                                                |
| `PORT`                                    | optional     | –            | Default 3000.                                                                                                                                                                                                                  |

## Rollout order

1. Build the image.
2. Run **migrate** and wait for success.
3. Redeploy **worker** (1 replica), then **api**.
4. Check the logs:
   - api: `[server] api listening on :3000`, and no `[outbox]` or `[pg-boss]` lines.
   - worker: `[worker] pg-boss workers and schedules started` and
     `[worker] outbox relay started (LISTEN + 1 s poll)`.
5. While the worker is down, the api keeps working: events wait in
   `outbox_event` and are delivered when the worker is back.

## Nightly jobs (Europe/Amsterdam)

| Job                   | When  | What                                                                                                                                                 |
| --------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `identity.retention`  | 03:00 | Inactive profiles (1 year) → soft delete; accounts deleted ≥ 60 days ago → purge. Dry-run unless `RETENTION_MODE=enforce`. Log prefix `[retention]`. |
| `outbox.housekeeping` | 03:30 | Deletes processed `outbox_event` rows older than 30 days. Dead rows stay.                                                                            |

pg-boss state lives in the `pgboss` schema (`pgboss.job`, `pgboss.schedule`).
