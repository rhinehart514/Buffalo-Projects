import { defineConfig, devices } from "@playwright/test";

const isCI = !!process.env["CI"];
const PORT = process.env["PORT"] || "3000";
const BASE_URL = process.env["BASE_URL"] || `http://localhost:${PORT}`;
const skipWebServer = process.env["PLAYWRIGHT_SKIP_WEB_SERVER"] === "1";
const useProductionServer =
  process.env["PLAYWRIGHT_USE_PRODUCTION_SERVER"] === "1";
const reuseExistingServer =
  !isCI && process.env["PLAYWRIGHT_REUSE_EXISTING_SERVER"] !== "0";
const presetAnalyticsConsent =
  process.env["PLAYWRIGHT_PRESET_ANALYTICS_CONSENT"] === "denied";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/*.next.spec.ts"],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Bound local runs while Next dev compiles; CI stays deterministic.
  workers: isCI ? 1 : 2,
  reporter: "html",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    storageState: presetAnalyticsConsent
      ? {
          cookies: [],
          origins: [
            {
              origin: BASE_URL,
              localStorage: [
                { name: "buffalo-analytics-consent", value: "denied" },
              ],
            },
          ],
        }
      : { cookies: [], origins: [] },
  },

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // A local release can use installed Chrome when the pinned browser bundle
        // is unavailable. The selected channel is explicit in the gate environment.
        channel:
          process.env["PLAYWRIGHT_CHROMIUM_CHANNEL"] === "chrome"
            ? "chrome"
            : undefined,
        launchOptions: {
          // Chromium disables software WebGL in some headless environments.
          // Make Map tests exercise MapLibre instead of silently taking the
          // deliberately tested no-WebGL recovery path.
          args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        },
      },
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
          command: useProductionServer ? "pnpm start:standalone" : "pnpm dev",
          url: BASE_URL,
          // Release runs opt into the standalone server so E2E exercises the
          // artifact built in the preceding workflow step. Local runs keep
          // fast JIT iteration through the development server.
          reuseExistingServer,
          timeout: 120 * 1000,
        },
      }),
});
