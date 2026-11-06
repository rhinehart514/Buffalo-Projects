import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import tsconfig from "../../tsconfig.base.json";

const root = path.dirname(fileURLToPath(import.meta.url));
if (
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] !== "1" ||
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] !== "demo-buffalo-staged" ||
  !["127.0.0.1:8180", "localhost:8180"].includes(
    process.env["FIRESTORE_EMULATOR_HOST"] ?? "",
  ) ||
  !["127.0.0.1:9099", "localhost:9099"].includes(
    process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "",
  )
) {
  throw new Error(
    "Staged integration tests require the isolated demo-buffalo-staged emulators",
  );
}

export default defineConfig({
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
      "tests/building/*.integration.test.ts",
      "tests/intelligence/*.integration.test.ts",
    ],
    setupFiles: [],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
