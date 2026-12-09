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
