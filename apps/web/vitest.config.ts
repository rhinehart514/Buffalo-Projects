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
        "@": path.resolve(__dirname, "./src"),
        "server-only": path.resolve(__dirname, "./src/test/server-only.ts"),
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
        "@buffalo/schema": path.resolve(
          __dirname,
          "../../packages/schema/src/index.ts",
        ),
      },
    },
    test: {
      environment: "jsdom",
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
        "src/test/integration/**",
        "playwright-report/**",
        ".next/**",
        ".next*/**",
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
          "**/*.test.ts",
          "**/*.test.tsx",
          "**/test/**",
          "**/*.config.*",
          "**/types/**",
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
