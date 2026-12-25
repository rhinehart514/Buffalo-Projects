import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import tsconfig from "../../tsconfig.base.json";

const root = path.dirname(fileURLToPath(import.meta.url));
if (
  !process.env["FIRESTORE_EMULATOR_HOST"] ||
  process.env["RECORD_EMULATOR_PROJECT"] !== "demo-buffalo-record"
) {
  throw new Error(
    "Run these with `pnpm test:record`; they need their own emulator",
  );
}

export default defineConfig({
  // Pages render here too (sharedLinkPage), with React's own JSX runtime.
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": path.join(root, "src"),
      "server-only": path.join(root, "src/test/server-only.ts"),
      ...Object.fromEntries(
        Object.entries(tsconfig.compilerOptions.paths).flatMap(
          ([name, sources]) =>
            sources
              .slice(0, 1)
              .map((source) => [
                name.includes("*") ? name.replace("/*", "") : name,
                path.resolve(
                  root,
                  "../..",
                  name.includes("*") ? source.replace("/*", "") : source,
                ),
              ]),
        ),
      ),
    },
  },
  test: {
    environment: "node",
    include: [
      "tests/projectRecord/*.integration.test.ts",
      "tests/building/*.integration.test.ts",
    ],
    fileParallelism: false,
    testTimeout: 180_000,
    hookTimeout: 60_000,
  },
});
