import { defineConfig, devices } from "@playwright/test";

const isCI = !!process.env["CI"];
const PORT = process.env["PORT"] || "3000";
const BASE_URL = process.env["BASE_URL"] || `http://localhost:${PORT}`;
const skipWebServer = process.env["PLAYWRIGHT_SKIP_WEB_SERVER"] === "1";
const reuseExistingServer =
  !isCI && process.env["PLAYWRIGHT_REUSE_EXISTING_SERVER"] !== "0";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/*.next.spec.ts"],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Only set workers on CI to satisfy exactOptionalPropertyTypes
  ...(isCI ? { workers: 1 as const } : {}),
  reporter: "html",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chrome-installed",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "Mobile Chrome",
      use: { ...devices["Pixel 5"] },
    },
    {
      name: "Mobile Safari",
      use: { ...devices["iPhone 12"] },
    },
  ],

  ...(skipWebServer
    ? {}
    : {
        webServer: {
          command: "pnpm dev",
          url: BASE_URL,
          // Keep local iteration fast while making CI and explicitly isolated
          // runs start and verify their own server.
          reuseExistingServer,
          timeout: 120 * 1000,
        },
      }),
});
