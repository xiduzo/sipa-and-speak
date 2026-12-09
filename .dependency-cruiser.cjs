"use strict";

/**
 * Architecture rules for Sip&Speak.
 *
 * Biome (Ultracite) checks code inside a file. This file checks which file may
 * import which file. Run it with `bun run check:arch`. The diagram of the
 * target architecture is in docs/architecture/target-architecture.html.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    // ── Package graph ─────────────────────────────────────────────────────
    {
      name: "no-circular",
      severity: "error",
      comment:
        "A cycle makes two modules one module. Move the shared part to a leaf.",
      from: {},
      to: { circular: true },
    },
    {
      name: "packages-never-import-apps",
      severity: "error",
      comment:
        "Apps compose packages. A package never knows which app runs it.",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "contracts-is-a-leaf",
      severity: "error",
      comment:
        "@sip-and-speak/contracts is the shared vocabulary every runtime (React Native, browser, Bun) imports. It depends on nothing, not even type-only. Its own tests may import bun:test.",
      from: { path: "^packages/contracts/", pathNot: "/__tests__/" },
      to: { pathNot: "^packages/contracts/" },
    },
    {
      name: "notifications-never-imports-api",
      severity: "error",
      comment:
        "Notifications reacts to domain events through Subscribers typed with @sip-and-speak/contracts; the outbox relay in api calls it, never the other way round. Importing api would recreate the cycle the outbox removed.",
      from: { path: "^packages/notifications/" },
      to: { path: "^packages/api/" },
    },
    // ── Bounded contexts in packages/api (ADR-0005) ───────────────────────
    {
      name: "api-context-public-api",
      severity: "error",
      comment:
        "A context's index.ts is its only public surface. Another context imports it through that file, never a deep path. Move what you need behind the owner's index.ts (a query, a command or a type).",
      from: {
        path: "^packages/api/src/contexts/([^/]+)/",
        pathNot: "(__tests__|__test-support__)/",
      },
      to: {
        path: "^packages/api/src/contexts/[^/]+/",
        pathNot: [
          "^packages/api/src/contexts/$1/",
          "^packages/api/src/contexts/[^/]+/index\\.ts$",
        ],
      },
    },
    {
      name: "api-context-public-api-from-outside",
      severity: "error",
      comment:
        "Code outside the contexts (the routers/ and composition/ roots, apps/server) also reaches a context only through its index.ts.",
      from: {
        pathNot: "^packages/api/src/contexts/|(__tests__|__test-support__)/",
      },
      to: {
        path: "^packages/api/src/contexts/[^/]+/",
        pathNot: "^packages/api/src/contexts/[^/]+/index\\.ts$",
      },
    },
    {
      name: "api-shared-never-imports-contexts",
      severity: "error",
      comment:
        "Shared api code (lib, outbox, jobs, unit-of-work, the tRPC init in src/index.ts, context.ts) sits below every context. Only the composition roots (routers/ for the AppRouter, composition/ for the worker) may import contexts.",
      from: {
        path: "^packages/api/src/(lib/|outbox/|jobs/|unit-of-work\\.ts$|index\\.ts$|context\\.ts$)",
        pathNot: "(__tests__|__test-support__)/",
      },
      to: { path: "^packages/api/src/contexts/" },
    },
    {
      name: "api-context-owns-its-tables",
      severity: "error",
      comment:
        "A context imports only its own schema module plus schema/auth (user, the shared kernel). Read another context's data through that context's index.ts query functions; change it through the owner's command or an event subscriber. The schema barrel and relations bypass this rule, so they are off limits too.",
      from: {
        path: "^packages/api/src/contexts/([^/]+)/",
        pathNot:
          "^packages/api/src/contexts/identity/|(__tests__|__test-support__)/",
      },
      to: {
        path: "^packages/db/src/schema/",
        pathNot: "^packages/db/src/schema/(auth|$1)\\.ts$",
      },
    },
    {
      name: "api-identity-owns-its-tables",
      severity: "error",
      comment:
        "Identity owns schema/identity and the alumni registry (schema/alumni), plus the shared schema/auth.",
      from: {
        path: "^packages/api/src/contexts/identity/",
        pathNot: "(__tests__|__test-support__)/",
      },
      to: {
        path: "^packages/db/src/schema/",
        pathNot: "^packages/db/src/schema/(auth|identity|alumni)\\.ts$",
      },
    },
    {
      name: "api-platform-schema-only-from-outbox",
      severity: "error",
      comment:
        "The outbox table (schema/platform) belongs to the unit of work and the relay. Contexts record events through commitAndEmit.",
      from: {
        path: "^packages/api/src/",
        pathNot:
          "^packages/api/src/(outbox/|unit-of-work\\.ts$)|(__tests__|__test-support__)/",
      },
      to: { path: "^packages/db/src/schema/platform\\.ts$" },
    },
    // ── Composition root & process roles (docs/CONTEXT.md) ───────────────
    {
      name: "only-server-composes",
      severity: "error",
      comment:
        "apps/server/src/compose.ts reads the server env and builds the db client, then passes both down. packages/auth is the one known exception (Better-Auth is built from env at import; see docs/CONTEXT.md, known gaps). Take a value as an argument instead.",
      from: {
        pathNot: "^(apps/server/|packages/auth/src/)",
      },
      to: { path: "^packages/env/src/server\\.ts$" },
    },
    {
      name: "apps-server-roles",
      severity: "error",
      comment:
        "The api role (api.ts) serves requests only: it never starts the outbox relay or the job runner, and the worker role (worker.ts) never builds the HTTP app. compose.ts and main.ts wire both.",
      from: { path: "^apps/server/src/api\\.ts$" },
      to: {
        path: "^apps/server/src/worker\\.ts$|^packages/api/src/(outbox/relay|jobs/pg-boss|composition/)",
      },
    },
    {
      name: "apps-server-worker-not-api",
      severity: "error",
      comment: "The worker role never builds the HTTP app.",
      from: { path: "^apps/server/src/worker\\.ts$" },
      to: { path: "^apps/server/src/api\\.ts$" },
    },
    {
      name: "clients-only-type-import-server",
      severity: "error",
      comment:
        "Native and web get server types (AppRouter) as type-only imports. Runtime code from api, db, auth or notifications pulls env validation and the DB client into the bundle.",
      from: { path: "^apps/(native|web)/" },
      to: {
        path: "^packages/(api|db|auth|notifications)/",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "production-code-never-imports-tests",
      severity: "error",
      comment: "Test helpers stay out of shipped code.",
      from: {
        pathNot:
          "(__tests__|__test-support__|\\.test\\.tsx?$|jest-setup|jest-mocks)",
      },
      to: { path: "(__tests__/|__test-support__/|\\.test\\.tsx?$)" },
    },
    // ── Native app: vertical feature slices ──────────────────────────────
    // apps/native/app/      expo-router route files: thin, render a screen
    // apps/native/features/ one folder per feature, public API in index.ts
    // apps/native/push/     notification registration, taps, foreground refresh
    // apps/native/shared/   domain-free code used by two or more features
    {
      name: "native-feature-public-api",
      severity: "error",
      comment:
        "A feature imports another feature only through its index.ts. Deep imports couple a feature to the other's internals.",
      from: { path: "^apps/native/features/([^/]+)/" },
      to: {
        path: "^apps/native/features/([^/]+)/",
        pathNot: [
          "^apps/native/features/$1/",
          "^apps/native/features/[^/]+/index\\.ts$",
        ],
      },
    },
    {
      name: "native-features-sit-below-routes-and-push",
      severity: "error",
      comment:
        "Features never import route files or the push module: app/ and push/ compose features, not the other way round. Tests may render a route file.",
      from: { path: "^apps/native/features/", pathNot: "/__tests__/" },
      to: { path: "^apps/native/(app|push)/" },
    },
    {
      name: "native-shared-is-domain-free",
      severity: "error",
      comment:
        "shared/ holds domain-free code. It never imports a feature, a route or push. Domain code belongs in a feature.",
      from: { path: "^apps/native/shared/" },
      to: { path: "^apps/native/(features|app|push)/" },
    },
    {
      name: "native-routes-are-thin",
      severity: "error",
      comment:
        "Route files import a feature's index.ts, shared/ or push/ only. Screens and their parts live in the feature.",
      from: { path: "^apps/native/app/" },
      to: {
        path: "^apps/native/",
        pathNot: [
          "^apps/native/features/[^/]+/index\\.ts$",
          "^apps/native/(shared|push)/",
          "^apps/native/global\\.css$",
        ],
      },
    },
    {
      name: "native-push-uses-feature-api",
      severity: "error",
      comment: "push/ reaches a feature only through its index.ts.",
      from: { path: "^apps/native/push/" },
      to: {
        path: "^apps/native/features/",
        pathNot: "^apps/native/features/[^/]+/index\\.ts$",
      },
    },
    {
      name: "native-no-horizontal-folders",
      severity: "error",
      comment:
        "The native app is sliced by feature. Type folders (components, hooks, utils, lib, contexts) at the app root are gone; put code in its feature or in shared/.",
      from: {},
      to: { path: "^apps/native/(components|hooks|utils|lib|contexts)/" },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      comment: "An import that does not resolve is a broken import.",
      from: {},
      to: {
        couldNotResolve: true,
        pathNot: "^(bun:|node:|virtual:|expo-router/entry)",
      },
    },
    // ── Web app verticals (apps/web/src) ──────────────────────────────────
    // public-site, admin and auth are verticals. routes/ holds thin TanStack
    // file routes; shared/ holds domain-free code that 2+ verticals use.
    {
      name: "web-vertical-public-api",
      severity: "error",
      comment:
        "A web vertical (public-site, admin, auth) imports another vertical only through that vertical's index.ts.",
      from: { path: "^apps/web/src/(public-site|admin|auth)/" },
      to: {
        path: "^apps/web/src/(public-site|admin|auth)/",
        pathNot: [
          "^apps/web/src/$1/",
          "^apps/web/src/(public-site|admin|auth)/index\\.ts$",
        ],
      },
    },
    {
      name: "web-shared-is-domain-free",
      severity: "error",
      comment:
        "apps/web/src/shared/ knows no vertical and no route. Move code that needs one into that vertical.",
      from: { path: "^apps/web/src/shared/" },
      to: { path: "^apps/web/src/(public-site|admin|auth|routes)/" },
    },
    {
      name: "web-public-site-never-imports-admin",
      severity: "error",
      comment:
        "The anonymous public site never pulls in the admin console, not even its index.",
      from: { path: "^apps/web/src/public-site/" },
      to: { path: "^apps/web/src/admin/" },
    },
    {
      name: "web-routes-are-thin",
      severity: "error",
      comment:
        "TanStack file routes import a vertical's index.ts or shared/ only. Page code lives in the vertical.",
      from: {
        path: "^apps/web/src/routes/",
        pathNot: "\\.test\\.tsx?$",
      },
      to: {
        path: "^apps/web/src/",
        pathNot: [
          "^apps/web/src/(public-site|admin|auth)/index\\.ts$",
          "^apps/web/src/shared/",
          "^apps/web/src/routes/",
          "^apps/web/src/index\\.css$",
        ],
      },
    },
    {
      name: "web-no-horizontal-folders",
      severity: "error",
      comment:
        "The web app is vertical. No components/, hooks/, utils/ or lib/ junk drawers: put code in its vertical or in shared/.",
      from: {},
      to: { path: "^apps/web/src/(components|hooks|utils|lib)/" },
    },
    {
      name: "web-no-horizontal-folders-from",
      severity: "error",
      comment:
        "Same rule, seen from the other side: a file in an old horizontal folder must move to its vertical or shared/.",
      from: { path: "^apps/web/src/(components|hooks|utils|lib)/" },
      to: {},
    },
    {
      name: "no-unresolvable",
      severity: "error",
      comment: "An import that does not resolve is a broken import.",
      from: {},
      to: {
        couldNotResolve: true,
        pathNot: "^(bun:|node:|virtual:|expo-router/entry)",
      },
    },

  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: {
      path: "(node_modules|/dist/|\\.expo/|routeTree\\.gen\\.ts$|/migrations/)",
    },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: [
        "import",
        "require",
        "node",
        "default",
        "types",
        "react-native",
      ],
      mainFields: ["module", "main", "types", "typings"],
      extensions: [".ts", ".tsx", ".d.ts", ".js", ".jsx", ".json"],
    },
    skipAnalysisNotInRules: true,
  },
};
