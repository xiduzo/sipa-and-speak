import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["./src/main.ts", "./src/migrate.ts"],
  format: "esm",
  outDir: "./dist",
  clean: true,
  noExternal: [/@sip-and-speak\/.*/u],
});
