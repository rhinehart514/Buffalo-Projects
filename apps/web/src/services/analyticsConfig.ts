export function getAnalyticsConfig() {
  return {
    enabled: process.env.NEXT_PUBLIC_ENABLE_ANALYTICS === "true",
    analyticsId:
      process.env.NEXT_PUBLIC_ANALYTICS_ID ||
      process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ||
      "",
    posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY || "",
    posthogHost:
      process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com",
  };
}
