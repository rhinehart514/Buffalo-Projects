export const ANALYTICS_CONSENT_KEY = "buffalo-analytics-consent";
export const ANALYTICS_CONSENT_CHANGED_EVENT =
  "buffalo-analytics-consent-changed";

export type AnalyticsConsentState = "granted" | "denied" | "unset";
let storageFallback: AnalyticsConsentState | null = null;

/** A denied choice still applies in this tab when browser storage is blocked. */
export function storeAnalyticsConsent(choice: "granted" | "denied"): void {
  if (typeof window === "undefined") {
    return;
  }
  storageFallback = choice;
  try {
    localStorage.setItem(ANALYTICS_CONSENT_KEY, choice);
    storageFallback = null;
  } catch {
    // The in-memory choice continues to protect all first-party callers.
  }
}

export function getStoredAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === "undefined") {
    return "unset";
  }
  if (storageFallback !== null) {
    return storageFallback;
  }

  try {
    const stored = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return stored === "granted" || stored === "denied" ? stored : "unset";
  } catch {
    return "unset";
  }
}

/**
 * Forwards a stored "no analytics" choice to first-party measurement
 * endpoints (search demand), which honor it alongside GPC and DNT.
 */
export function analyticsChoiceHeaders(): Record<string, string> {
  return getStoredAnalyticsConsent() === "denied"
    ? { "x-analytics-consent": "denied" }
    : {};
}

/**
 * Runs during HTML parsing, before first paint, so the server-rendered consent
 * banner stays hidden for people who already chose.
 */
export const ANALYTICS_CONSENT_STORED_SCRIPT = `try{var c=localStorage.getItem(${JSON.stringify(ANALYTICS_CONSENT_KEY)});if(c==="granted"||c==="denied")document.documentElement.dataset.analyticsConsent=c}catch(e){}`;
