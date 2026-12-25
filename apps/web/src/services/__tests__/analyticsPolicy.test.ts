// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  analyticsContentGroup,
  analyticsPageUrl,
  analyticsPrivacySignal,
  isAnalyticsHostAllowed,
} from "../analyticsPolicy";
import AnalyticsService from "../analyticsService";
import type { TrackedEvent } from "../trackingPlan";

/** Delivery tests use their own names; product code can only send planned events. */
const unplanned = (name: string) => name as TrackedEvent;

afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

describe("analytics environment and URL policy", () => {
  it("honors the same privacy signals for all analytics clients", () => {
    expect(analyticsPrivacySignal({ doNotTrack: "1" })).toBe(true);
    expect(analyticsPrivacySignal({ globalPrivacyControl: true })).toBe(true);
    expect(
      analyticsPrivacySignal({ doNotTrack: "0", globalPrivacyControl: false }),
    ).toBe(false);
  });

  it.each([
    "http://localhost:3000/",
    "https://preview.vercel.app/",
    "https://buffaloprojects.com.attacker.test/",
    "http://buffaloprojects.com/",
    "https://buffaloprojects.com:3105/",
  ])("excludes %s from production measurement", (url) => {
    expect(isAnalyticsHostAllowed(url)).toBe(false);
  });

  it("allows only the public production origin", () => {
    expect(isAnalyticsHostAllowed("https://buffaloprojects.com/jobs")).toBe(
      true,
    );
    expect(isAnalyticsHostAllowed("malformed")).toBe(false);
  });

  it("never starts a tag from a consented localhost session", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ID", "G-TEST");
    localStorage.setItem("buffalo-analytics-consent", "granted");
    AnalyticsService.track(unplanned("development_event"));
    await AnalyticsService.initialize();
    expect(document.querySelector("script[data-buffalo-analytics]")).toBeNull();
  });

  it("drops arbitrary campaign fields and identifying values", () => {
    expect(
      analyticsPageUrl(
        "/jobs?utm_source=linkedin&utm_content=jane@example.com&utm_extra=secret&gclid=identifier&q=private#recovery",
        "https://buffaloprojects.com",
      ),
    ).toBe("https://buffaloprojects.com/jobs?utm_source=linkedin");
  });

  it("names a builder's private pages by shape only", () => {
    const base = "https://buffaloprojects.com";
    expect(analyticsPageUrl("/b/jane", base)).toBe(`${base}/b/:handle`);
    expect(analyticsPageUrl("/b/jane/launch?via=share", base)).toBe(
      `${base}/b/:handle/:project?via=share`,
    );
    expect(analyticsPageUrl("/builders", base)).toBe(`${base}/builders`);
  });

  it("never sends the link of an order page or of someone's order", () => {
    const base = "https://buffaloprojects.com";
    expect(analyticsPageUrl("/order/secret-token", base)).toBe(
      `${base}/order/:link`,
    );
    expect(analyticsPageUrl("/order/yours/secret-token", base)).toBe(
      `${base}/order/yours/:link`,
    );
  });

  it("keeps how a visit came (a sent link or an agent's answer) and nothing else", () => {
    expect(
      analyticsPageUrl(
        "/events/tuesdays?via=share&going=1",
        "https://buffaloprojects.com",
      ),
    ).toBe("https://buffaloprojects.com/events/tuesdays?via=share");
    expect(
      analyticsPageUrl(
        "/check?address=x.com&via=mcp",
        "https://buffaloprojects.com",
      ),
    ).toBe("https://buffaloprojects.com/check?via=mcp");
  });

  it.each([
    ["/", "home"],
    ["/jobs/full-time", "jobs"],
    ["/events/this-week", "events"],
    ["/tonight", "events"],
    ["/organizations/acme", "organizations"],
    ["/b/some-builder", "builders"],
    ["/builders", "builders"],
    ["/asks", "asks"],
    ["/reports/tech-hiring-pulse/2026-09", "data"],
    ["/about", "other"],
  ])("groups %s under %s", (path, group) => {
    expect(analyticsContentGroup(path)).toBe(group);
  });
});
