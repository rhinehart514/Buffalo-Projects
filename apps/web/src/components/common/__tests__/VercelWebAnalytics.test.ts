import { analyticsPrivacySignal } from "@/services/analyticsPolicy";
import { afterEach, describe, expect, it } from "vitest";

import { ANALYTICS_CONSENT_KEY } from "@/services/analyticsConsent";

import { sanitizeVercelAnalyticsEvent } from "../VercelWebAnalytics";

afterEach(() => {
  localStorage.clear();
});

describe("Vercel Web Analytics", () => {
  it("keeps the path and campaign tags but drops search text and fragments", () => {
    expect(
      sanitizeVercelAnalyticsEvent({
        type: "pageview",
        url: "https://buffaloprojects.com/jobs?q=nurse+jane@example.com&utm_source=linkedin#apply",
      }),
    ).toEqual({
      type: "pageview",
      url: "https://buffaloprojects.com/jobs?utm_source=linkedin",
    });
  });

  it("sends nothing after the visitor declines analytics", () => {
    localStorage.setItem(ANALYTICS_CONSENT_KEY, "denied");
    expect(
      sanitizeVercelAnalyticsEvent({
        type: "pageview",
        url: "https://buffaloprojects.com/",
      }),
    ).toBeNull();
  });

  it("still counts visitors who have not answered the banner", () => {
    expect(
      sanitizeVercelAnalyticsEvent({
        type: "pageview",
        url: "https://buffaloprojects.com/events",
      })?.url,
    ).toBe("https://buffaloprojects.com/events");
  });

  it("excludes preview and development events", () => {
    for (const url of [
      "http://localhost:3000/",
      "https://preview.vercel.app/",
    ]) {
      expect(
        sanitizeVercelAnalyticsEvent({ type: "pageview", url }),
      ).toBeNull();
    }
  });

  it("honors Global Privacy Control and Do Not Track", () => {
    expect(
      analyticsPrivacySignal({ globalPrivacyControl: true, doNotTrack: null }),
    ).toBe(true);
    expect(analyticsPrivacySignal({ doNotTrack: "1" })).toBe(true);
    expect(analyticsPrivacySignal({ doNotTrack: "0" })).toBe(false);
  });
});
