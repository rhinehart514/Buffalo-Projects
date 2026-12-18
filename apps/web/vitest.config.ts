import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import tsconfig from "../../tsconfig.base.json";

import SNAPSHOT_FILES from "./src/data/snapshotFiles.json";

import { withoutLiveServiceKeys } from "./src/test/live-service-env";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  // Only the committed, inert .env.test feeds unit tests. Vite's loadEnv would
  // also merge .env.local, which carries live keys on developer machines.
  const envFile = path.resolve(__dirname, `.env.${mode}`);
  const env = withoutLiveServiceKeys(
    existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {},
  );

  return {
    plugins: [react()],
    resolve: {
      alias: [
        // Unit tests read the fixed sample in src/test/snapshots, never the
        // published snapshots in src/data: those change with every daily
        // refresh, and tests that counted them failed the refresh five times
        // (AGENTS.md safeguard 4). scripts/check-live-data-tests.mjs keeps
        // tests from reading src/data around this.
        {
          find: /^@\/data\/bundledSnapshots$/u,
          replacement: path.resolve(
            __dirname,
            "./src/test/fixtureSnapshots.ts",
          ),
        },
        ...Object.values(SNAPSHOT_FILES).map((file) => ({
          find: new RegExp(
            `^(?:@/data/|\\./)${file.replace(".", "\\.")}$`,
            "u",
          ),
          replacement: path.resolve(__dirname, "./src/test/snapshots", file),
        })),
        ...Object.entries({
          // Ahead of "@": next/font only runs inside Next's compiler.
          "@/fonts/franklin": path.resolve(__dirname, "./src/test/franklin.ts"),
          "@/fonts/site": path.resolve(__dirname, "./src/test/site.ts"),
          "@/fonts/season": path.resolve(__dirname, "./src/test/season.ts"),
          "@": path.resolve(__dirname, "./src"),
          "server-only": path.resolve(__dirname, "./src/test/server-only.ts"),
          ...Object.fromEntries(
            Object.entries(tsconfig.compilerOptions.paths).flatMap(
              ([name, sources]) =>
                sources
                  .slice(0, 1)
                  .map((source) => [
                    name.includes("*") ? name.replace("/*", "") : name,
                    path.resolve(
                      __dirname,
                      "../..",
                      name.includes("*") ? source.replace("/*", "") : source,
                    ),
                  ]),
            ),
          ),
        }).map(([find, replacement]) => ({ find, replacement })),
      ],
    },
    test: {
      // Most tests are plain logic and don't need a DOM, so they run in Node.
      // Component tests (*.test.tsx) get jsdom. A .test.ts file that needs the
      // DOM opts in with a `// @vitest-environment jsdom` first line.
      projects: [
        {
          extends: true,
          test: {
            name: "node",
            environment: "node",
            include: ["**/*.test.ts"],
          },
        },
        {
          extends: true,
          test: {
            name: "dom",
            environment: "jsdom",
            include: ["**/*.test.tsx"],
          },
        },
      ],
      // Coverage instrumentation and module isolation can push integration-heavy
      // tests beyond Vitest's 5-second default on constrained CI runners.
      testTimeout: 30_000,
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
        // Node's own test runner owns these (root `test:scripts`); Vitest finds no suites in them.
        "src/**/*.test.mjs",
        "context/**",
        ".claude/**",
        "**/.claude/**",
        // Local scratch copies and generated output are not source; picking
        // them up runs stale duplicates of real tests.
        "**/.scratch/**",
        "**/.cleanup-audit/**",
        "**/.artifacts/**",
        "**/.codex-runtime/**",
        "**/.cache/**",
        "artifacts/**",
        "output/**",
        "coverage/**",
        "cosmos-export/**",
        "test-results/**",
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
          // Generated third-party browser bundle; authored integration remains covered.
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
          ".dev/**",
          "tests/**",
          "scripts/**",
          ".claude/**",
          "**/.claude/**",
          "**/__tests__/**",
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
    },
  };
});
