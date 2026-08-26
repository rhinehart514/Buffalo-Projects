export const ANALYTICS_CONSENT_KEY = "buffalo-analytics-consent";

export type AnalyticsConsentState = "granted" | "denied" | "unset";

export function getStoredAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === "undefined") {
    return "unset";
  }

  try {
    const stored = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return stored === "granted" || stored === "denied" ? stored : "unset";
  } catch {
    return "unset";
  }
}
