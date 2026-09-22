import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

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
      "@buffalo/schema": path.join(root, "../../packages/schema/src/index.ts"),
      "@buffalo/projectmd": path.join(
        root,
        "../../packages/projectmd/src/index.ts",
      ),
      "@buffalo/capability-runtime": path.join(
        root,
        "../../packages/capability-runtime/src/index.ts",
      ),
      "@buffalo/module-contracts": path.join(
        root,
        "../../packages/module-contracts/src/index.ts",
      ),
      "@buffalo/projection-contracts": path.join(
        root,
        "../../packages/projection-contracts/src/index.ts",
      ),
      "@buffalo/surface-runtime": path.join(
        root,
        "../../packages/surface-runtime/src/index.ts",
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
