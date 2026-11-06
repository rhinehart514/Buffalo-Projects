import { afterEach, expect, it, vi } from "vitest";

import { getAnalyticsConfig } from "./analyticsConfig";

afterEach(() => vi.unstubAllEnvs());
it("requires opt-in and resolves configured analytics providers in precedence order", () => {
  for (const key of [
    "NEXT_PUBLIC_ENABLE_ANALYTICS",
    "NEXT_PUBLIC_ANALYTICS_ID",
    "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
    "NEXT_PUBLIC_POSTHOG_KEY",
    "NEXT_PUBLIC_POSTHOG_HOST",
  ])
    {vi.stubEnv(key, "");}
  expect(getAnalyticsConfig()).toEqual({
    enabled: false,
    analyticsId: "",
    posthogKey: "",
    posthogHost: "https://app.posthog.com",
  });
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "G-FALLBACK");
  expect(getAnalyticsConfig().analyticsId).toBe("G-FALLBACK");
  vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
  vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ID", "G-PRIMARY");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "ph_test");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://analytics.example.org");
  expect(getAnalyticsConfig()).toEqual({
    enabled: true,
    analyticsId: "G-PRIMARY",
    posthogKey: "ph_test",
    posthogHost: "https://analytics.example.org",
  });
});
