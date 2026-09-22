import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  plugins: [react()],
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
      "src/intelligence/**/*.test.ts",
      "src/intelligence/**/*.test.tsx",
    ],
    setupFiles: [],
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
