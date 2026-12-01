import { afterEach, expect, it, vi } from "vitest";

import { getAnalyticsConfig } from "./analyticsConfig";

afterEach(() => vi.unstubAllEnvs());
it("requires opt-in and prefers the explicit GA4 id over the Firebase one", () => {
  for (const key of [
    "NEXT_PUBLIC_ENABLE_ANALYTICS",
    "NEXT_PUBLIC_ANALYTICS_ID",
    "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
  ]) {
    vi.stubEnv(key, "");
  }
  expect(getAnalyticsConfig()).toEqual({
    enabled: false,
    analyticsId: "",
  });
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "G-FALLBACK");
  expect(getAnalyticsConfig().analyticsId).toBe("G-FALLBACK");
  vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
  vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ID", "G-PRIMARY");
  expect(getAnalyticsConfig()).toEqual({
    enabled: true,
    analyticsId: "G-PRIMARY",
  });
});
