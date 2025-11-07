import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  // Load test environment variables from .env.test
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: [
        "./src/test/setup.ts",
        "./src/test/setup/firebase-mocks.ts",
      ],
      exclude: [
        "**/node_modules/**",
        "**/dist/**",
        ".dev/**",
        "tests/**",
        "playwright-report/**",
        ".next/**",
      ],
      globals: true,
      env,
      coverage: {
        reporter: ["text", "json-summary", "html"],
      },
    },
  };
});
