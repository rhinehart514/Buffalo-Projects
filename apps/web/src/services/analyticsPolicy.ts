const CAMPAIGN_PARAMETERS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_id",
] as const;

/** Production measurements never include localhost or preview hosts. */
export function isAnalyticsHostAllowed(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "buffaloprojects.com" &&
      parsed.port === ""
    );
  } catch {
    return false;
  }
}

/** Only campaign labels, never searches, recovery tokens or click identifiers. */
export function analyticsPageUrl(value: string, baseUrl: string): string {
  try {
    const url = new URL(value, baseUrl);
    const campaign = new URLSearchParams();
    for (const key of CAMPAIGN_PARAMETERS) {
      const label = url.searchParams.get(key);
      // Short campaign labels can be shared; arbitrary text and emails cannot.
      if (label && /^[A-Za-z0-9][A-Za-z0-9._~-]{0,99}$/.test(label)) {
        campaign.set(key, label);
      }
    }
    url.search = campaign.toString();
    url.hash = "";
    return url.toString();
  } catch {
    return "/";
  }
}

export interface AnalyticsPrivacySignals {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}

export function analyticsPrivacySignal(
  signals: AnalyticsPrivacySignals | undefined = typeof navigator ===
  "undefined"
    ? undefined
    : navigator,
): boolean {
  return signals?.doNotTrack === "1" || signals?.globalPrivacyControl === true;
}
