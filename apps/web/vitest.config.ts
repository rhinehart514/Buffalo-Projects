import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  // Load test environment variables from .env.test
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],
    resolve: {
      alias: {
        // Ahead of "@": next/font only runs inside Next's compiler.
        "@/fonts/franklin": path.resolve(__dirname, "./src/test/franklin.ts"),
        "@": path.resolve(__dirname, "./src"),
        "server-only": path.resolve(__dirname, "./src/test/server-only.ts"),
        "@buffalo/capability-runtime": path.resolve(
          __dirname,
          "../../packages/capability-runtime/src/index.ts",
        ),
        "@buffalo/module-contracts": path.resolve(
          __dirname,
          "../../packages/module-contracts/src/index.ts",
        ),
        "@buffalo/scanner": path.resolve(
          __dirname,
          "../../packages/scanner/src/index.ts",
        ),
        "@buffalo/density": path.resolve(
          __dirname,
          "../../packages/density/src/index.ts",
        ),
        "@buffalo/projectmd": path.resolve(
          __dirname,
          "../../packages/projectmd/src/index.ts",
        ),
        "@buffalo/projection-contracts": path.resolve(
          __dirname,
          "../../packages/projection-contracts/src/index.ts",
        ),
        "@buffalo/schema": path.resolve(
          __dirname,
          "../../packages/schema/src/index.ts",
        ),
        "@buffalo/surface-runtime": path.resolve(
          __dirname,
          "../../packages/surface-runtime/src/index.ts",
        ),
      },
    },
    test: {
      environment: "jsdom",
      // Coverage instrumentation and module isolation can push integration-heavy
      // tests beyond Vitest's 5-second default on constrained CI runners.
      testTimeout: 30_000,
      // next-view-transitions ships ESM that imports "next/link" without an
      // extension; Node's loader rejects that, so let Vite transform it.
      server: {
        deps: {
          inline: ["next-view-transitions"],
        },
      },
      setupFiles: ["./src/test/setup.ts", "./src/test/setup/firebase-mocks.ts"],
      exclude: [
        "**/node_modules/**",
        "**/dist/**",
        ".dev/**",
        "tests/**",
        "tmp/**",
        "src/test/integration/**",
        "playwright-report/**",
        ".next/**",
        ".next*/**",
        "scripts/**",
        "context/**",
        ".claude/**",
        "**/.claude/**",
      ],
      globals: true,
      env,
      coverage: {
        provider: "v8", // Faster coverage collection than istanbul
        reporter: ["text", "json-summary", "html", "lcov"],
        clean: true,
        cleanOnRerun: true,
        exclude: [
          "**/node_modules/**",
          "**/.next/**",
          "**/.next*/**",
          "**/coverage/**",
          "**/dist/**",
          // Cosmos exports are generated browser bundles, not source code.
          "**/cosmos-export/**",
          // Generated third-party browser bundles; authored integration remains covered.
          "public/places/469-franklin/model/model.js",
          "public/vendor/maplibre/**",
          "tmp/**",
          "**/*.test.ts",
          "**/*.test.tsx",
          "**/test/**",
          "**/*.config.*",
          "**/types/**",
          "**/*Types.ts",
          "**/*.d.ts",
          "**/*.stories.tsx",
          "**/*.stories.ts",
          "**/src/stories/**",
          ".dev/**",
          "tests/**",
          "scripts/**",
          ".claude/**",
          "**/.claude/**",
          "**/__tests__/**",
          // Generated supply snapshots are data fixtures, not executable behavior.
          "src/data/43north-jobs.ts",
          "src/data/buffalo-jobs.ts",
          "src/tokens/generated/scales.ts",
          // Local screenshot utility; browser behavior is verified separately.
          "bp-shot.mjs",
          // Barrel/re-export files (zero logic, just re-exports)
          "src/services/database/index.ts",
          "src/services/database/_helpers.ts",
          "src/stores/workspace/index.ts",
          "src/stores/workspace/types.ts",
        ],
        thresholds: {
          // Keep the aggregate gate just below the verified worktree result so
          // coverage cannot drift back toward the former permissive baseline.
          branches: 74,
          functions: 80,
          lines: 70,
          statements: 70,
        },
      },
      fileParallelism: false,
    },
  };
});
