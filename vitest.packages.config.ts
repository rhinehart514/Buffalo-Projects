import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  resolve: {
    alias: {
      "@buffalo/capability-runtime": `${root}packages/capability-runtime/src/index.ts`,
      "@buffalo/core/hosted": `${root}packages/core/src/hosted.ts`,
      "@buffalo/core/projects": `${root}packages/core/src/projects.ts`,
      "@buffalo/core/sync": `${root}packages/core/src/sync.ts`,
      "@buffalo/core": `${root}packages/core/src/index.ts`,
      "@buffalo/density": `${root}packages/density/src/index.ts`,
      "@buffalo/projectmd": `${root}packages/projectmd/src/index.ts`,
      "@buffalo/project-client": `${root}packages/project-client/src/index.ts`,
      "@buffalo/module-contracts": `${root}packages/module-contracts/src/index.ts`,
      "@buffalo/projection-contracts": `${root}packages/projection-contracts/src/index.ts`,
      "@buffalo/scanner": `${root}packages/scanner/src/index.ts`,
      "@buffalo/schema": `${root}packages/schema/src/index.ts`,
      "@buffalo/surface-runtime": `${root}packages/surface-runtime/src/index.ts`,
      "@buffalo/ui": `${root}packages/ui/src/index.ts`,
    },
  },
  test: {
    include: [
      "apps/cli/src/**/*.{test,spec}.ts",
      "apps/mcp/src/**/*.{test,spec}.ts",
      "packages/*/src/**/*.{test,spec}.ts",
      "scripts/status/**/*.test.mjs",
    ],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.scratch/**",
      "**/.cleanup-audit/**",
      "**/.artifacts/**",
      "**/artifacts/**",
      "**/output/**",
    ],
    coverage: {
      include: ["packages/*/src/**/*.ts"],
      exclude: ["packages/*/src/**/*.test.ts"],
      reporter: ["text", "json-summary"],
      // Shared packages are small, behavior-heavy modules. Keep their aggregate
      // gate high enough that one well-tested package cannot mask several weak
      // ones; the focused package tests provide the per-module proof.
      thresholds: {
        statements: 90,
        branches: 80,
        functions: 90,
        lines: 90,
      },
    },
  },
});
