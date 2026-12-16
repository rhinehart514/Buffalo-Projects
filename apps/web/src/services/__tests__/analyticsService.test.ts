// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://buffaloprojects.com/"}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type AnalyticsServiceClass from "../analyticsService";
import type { TrackedEvent } from "../trackingPlan";

/** Delivery tests use their own names; product code can only send planned events. */
const unplanned = (name: string) => name as TrackedEvent;

let AnalyticsService: typeof AnalyticsServiceClass;

async function freshAnalytics() {
  vi.resetModules();
  AnalyticsService = (await import("../analyticsService")).default;
}

/** The GA4 `event` commands the tag would send, read from its queue. */
function sentEvents(): unknown[][] {
  return (window.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter(([command]) => command === "event");
}

/** The parameters of every sent event with this name. */
function sent(name: string): unknown[] {
  return sentEvents()
    .filter(([, event]) => event === name)
    .map(([, , params]) => params);
}

function removeTags() {
  document
    .querySelectorAll("script[data-buffalo-analytics]")
    .forEach((script) => script.remove());
}

describe("AnalyticsService", () => {
  beforeEach(async () => {
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
    vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ID", "G-TEST");
    localStorage.setItem("buffalo-analytics-consent", "granted");
    window.history.replaceState({}, "", "/");
    removeTags();
    window.dataLayer = [];
    Object.defineProperty(window, "gtag", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    await freshAnalytics();
    await AnalyticsService.initialize();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it("drops interactions before consent instead of replaying them", async () => {
    localStorage.removeItem("buffalo-analytics-consent");
    removeTags();
    await freshAnalytics();
    AnalyticsService.track(unplanned("bs_sheet_open"));
    await AnalyticsService.initialize();
    expect(document.querySelector("script[data-buffalo-analytics]")).toBeNull();
    AnalyticsService.setConsent(true);
    await AnalyticsService.initialize();
    expect(JSON.stringify(window.dataLayer)).not.toContain("bs_sheet_open");
  });

  it("disables GA and drops events attempted offline or after consent is revoked", async () => {
    await freshAnalytics();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    AnalyticsService.track(unplanned("waiting_event"));
    AnalyticsService.setConsent(false);
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
    AnalyticsService.track(unplanned("denied_event"));
    await AnalyticsService.initialize();
    expect(window).toHaveProperty("ga-disable-G-TEST", true);
    AnalyticsService.setConsent(true);
    await AnalyticsService.initialize();
    expect(JSON.stringify(window.dataLayer)).not.toContain("denied_event");
    expect(JSON.stringify(window.dataLayer)).not.toContain("waiting_event");
  });

  it("clears tag commands that were waiting for the network before denial", () => {
    window.dataLayer = [["event", "pending_source_opened"]];
    AnalyticsService.setConsent(false);
    expect(JSON.stringify(window.dataLayer)).not.toContain(
      "pending_source_opened",
    );
  });

  it("honors a browser privacy signal even with stored permission", () => {
    Object.defineProperty(navigator, "doNotTrack", {
      configurable: true,
      value: "1",
    });
    try {
      AnalyticsService.track(unplanned("private_event"));
      expect(sent("private_event")).toHaveLength(0);
    } finally {
      Object.defineProperty(navigator, "doNotTrack", {
        configurable: true,
        value: null,
      });
    }
  });

  it("keeps campaign labels while dropping searches, tokens and fragments", () => {
    window.history.replaceState(
      {},
      "",
      "/jobs?utm_source=linkedin&utm_medium=social&utm_campaign=fall&q=private&token=secret&utm_term=private#recovery",
    );
    AnalyticsService.pageView("/jobs");
    expect(sent("page_view")).toEqual([
      expect.objectContaining({
        page_location:
          "https://buffaloprojects.com/jobs?utm_source=linkedin&utm_medium=social&utm_campaign=fall",
      }),
    ]);
    expect(JSON.stringify(sentEvents())).not.toMatch(/private|secret|recovery/);
  });

  it("labels each page view with its section", () => {
    AnalyticsService.pageView("/events/this-week");
    AnalyticsService.pageView("/b/some-builder");
    AnalyticsService.pageView("/");
    expect(sent("page_view")).toEqual([
      expect.objectContaining({ content_group: "events" }),
      expect.objectContaining({ content_group: "builders" }),
      expect.objectContaining({ content_group: "home" }),
    ]);
  });

  it("records one view per navigation, including a return to an earlier route", () => {
    AnalyticsService.pageView("/jobs");
    AnalyticsService.pageView("/jobs");
    AnalyticsService.pageView("/events");
    AnalyticsService.pageView("/jobs");
    expect(sent("page_view")).toHaveLength(3);
  });

  it("shares one GA script across repeated initialization and consent renewal", async () => {
    await freshAnalytics();
    await Promise.all([
      AnalyticsService.initialize(),
      AnalyticsService.initialize(),
    ]);
    AnalyticsService.setConsent(false);
    AnalyticsService.setConsent(true);
    await AnalyticsService.initialize();
    expect(
      document.querySelectorAll('script[data-buffalo-analytics="ga"]'),
    ).toHaveLength(1);
  });

  it("does not assign revenue to count-only cohort outcomes", () => {
    AnalyticsService.trackConversion("cohort_interest_registered", undefined, {
      source: "landing",
    });
    const [payload] = sent("conversion_cohort_interest_registered");
    expect(payload).toEqual(expect.objectContaining({ source: "landing" }));
    expect(payload).not.toHaveProperty("value");
    expect(payload).not.toHaveProperty("currency");
  });

  it("records a valued conversion with its currency", () => {
    AnalyticsService.trackConversion("cohort_interest_registered", 25, {
      source: "invite",
    });
    expect(sent("conversion_cohort_interest_registered")).toEqual([
      expect.objectContaining({ value: 25, currency: "USD", source: "invite" }),
    ]);
  });

  it("strips Map query and item values from page-view payloads", () => {
    window.history.replaceState(
      {},
      "",
      "/?q=private%20search&item=private-project",
    );

    AnalyticsService.pageView(
      "/?q=private%20search&item=private-project#inspector",
    );

    expect(sent("page_view")).toEqual([
      expect.objectContaining({
        page_location: `${window.location.origin}/`,
        page_path: "/",
      }),
    ]);
    const properties = JSON.stringify(sent("page_view"));
    expect(properties).not.toContain("private-project");
    expect(properties).not.toContain("private search");
  });

  it("falls back safely when a page-view path is not URL parseable", () => {
    AnalyticsService.pageView("http://[bad#private");

    expect(sent("page_view")).toEqual([
      expect.objectContaining({
        page_location: "/",
        page_path: "/",
        content_group: "home",
      }),
    ]);
  });

  it("flushes events queued before initialization once GA is available", async () => {
    removeTags();
    window.dataLayer = [];
    await freshAnalytics();

    AnalyticsService.track(unplanned("queued_event"), { value: 7 });
    await AnalyticsService.initialize();

    expect(document.querySelector('script[src*="G-TEST"]')).not.toBeNull();
    expect(window.gtag).toBeTypeOf("function");
    expect(sent("queued_event")).toEqual([
      expect.objectContaining({ value: 7 }),
    ]);
  });

  it("does not deliver events or load scripts when disabled or offline", async () => {
    removeTags();
    window.dataLayer = [];
    await freshAnalytics();
    vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "false");
    AnalyticsService.track(unplanned("disabled_event"));
    await AnalyticsService.initialize();
    expect(document.querySelector("script[data-buffalo-analytics]")).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    AnalyticsService.track(unplanned("offline_event"));
    await AnalyticsService.initialize();
    expect(document.querySelector("script[data-buffalo-analytics]")).toBeNull();
    expect(sentEvents()).toHaveLength(0);
  });

  it("removes a failed GA script and protects event delivery failures", () => {
    const script = document.querySelector("script[src*='googletagmanager']");
    expect(script).not.toBeNull();
    script?.dispatchEvent(new Event("error"));
    expect(window.gtag).toBeUndefined();

    Object.defineProperty(window, "gtag", {
      configurable: true,
      writable: true,
      value: vi.fn(() => {
        throw new Error("gtag unavailable");
      }),
    });
    expect(() =>
      AnalyticsService.track(unplanned("safe_failure"), { value: 1 }),
    ).not.toThrow();
  });

  it("persists consent while exposing unset, granted, and denied states", () => {
    localStorage.removeItem("buffalo-analytics-consent");
    expect(AnalyticsService.getConsentState()).toBe("unset");
    AnalyticsService.setConsent(false);
    expect(AnalyticsService.getConsentState()).toBe("denied");
    expect(window).toHaveProperty("ga-disable-G-TEST", true);
    AnalyticsService.setConsent(true);
    expect(AnalyticsService.getConsentState()).toBe("granted");
  });

  it("treats unavailable browser storage as unset consent", () => {
    const getItemMock = vi
      .spyOn(localStorage, "getItem")
      .mockImplementation(() => {
        throw new Error("storage unavailable");
      });

    expect(AnalyticsService.getConsentState()).toBe("unset");
    getItemMock.mockRestore();
  });

  it("still turns GA off when browser storage cannot be written", () => {
    const setItemMock = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("storage unavailable");
      });

    AnalyticsService.setConsent(false);

    expect(AnalyticsService.getConsentState()).toBe("denied");
    expect(window).toHaveProperty("ga-disable-G-TEST", true);
    setItemMock.mockRestore();
  });

  it("sends a private builder page's shape, never its handle, project or title", () => {
    window.history.replaceState(
      {},
      "",
      "/b/jane-doe/secret-launch?utm_source=x",
    );
    document.title = "Secret Launch · Buffalo Projects";
    AnalyticsService.pageView("/b/jane-doe/secret-launch");
    AnalyticsService.track("outbound_click", { destination_host: "a.com" });

    const payload = JSON.stringify(sentEvents());
    expect(payload).not.toMatch(/jane-doe|secret-launch|Secret Launch/);
    expect(sent("page_view")[0]).toMatchObject({
      page_path: "/b/:handle/:project",
      page_title: "/b/:handle/:project",
      content_group: "builders",
    });
    expect(sent("outbound_click")[0]).toMatchObject({
      page_location:
        "https://buffaloprojects.com/b/:handle/:project?utm_source=x",
      page_title: "/b/:handle/:project",
    });
  });

  it("counts an account's first sign-in as sign_up and later ones as login", () => {
    const now = new Date().toUTCString();
    AnalyticsService.signedIn("github", { metadata: { creationTime: now } });
    AnalyticsService.signedIn("email", {
      metadata: { creationTime: "Mon, 01 Dec 2025 00:00:00 GMT" },
    });
    expect(sent("sign_up")).toEqual([
      expect.objectContaining({ method: "github" }),
    ]);
    expect(sent("login")).toEqual([
      expect.objectContaining({ method: "email" }),
    ]);
  });
});
