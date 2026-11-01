// @vitest-environment-options {"url":"https://buffaloprojects.com/"}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const captureMock = vi.fn();

import AnalyticsService from "../analyticsService";

describe("AnalyticsService page views", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
    vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ID", "G-TEST");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    localStorage.setItem("buffalo-analytics-consent", "granted");
    window.history.replaceState({}, "", "/");
    document
      .querySelectorAll("script[data-buffalo-analytics]")
      .forEach((script) => script.remove());
    window.dataLayer = [];
    Object.defineProperty(window, "posthog", {
      configurable: true,
      writable: true,
      value: { capture: captureMock, opt_out_capturing: vi.fn() },
    });
    Object.defineProperty(window, "gtag", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    Object.assign(AnalyticsService, {
      initialized: true,
      userId: null,
      queue: [],
      initialization: null,
      initializationRevision: -1,
      consentRevision: 0,
      consentDenied: false,
      lastPageView: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it("drops interactions before consent instead of replaying them", async () => {
    localStorage.removeItem("buffalo-analytics-consent");
    Object.assign(AnalyticsService, { initialized: false });
    AnalyticsService.track("bs_sheet_open");
    await AnalyticsService.initialize();
    expect(document.querySelector("script[data-buffalo-analytics]")).toBeNull();
    AnalyticsService.setConsent(true);
    await AnalyticsService.initialize();
    expect(JSON.stringify(window.dataLayer)).not.toContain("bs_sheet_open");
  });

  it("disables GA and clears permitted pending events when consent is revoked", async () => {
    Object.assign(AnalyticsService, { initialized: false });
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: false,
    });
    AnalyticsService.track("waiting_event");
    AnalyticsService.setConsent(false);
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
    AnalyticsService.track("denied_event");
    await AnalyticsService.initialize();
    expect(window).toHaveProperty("ga-disable-G-TEST", true);
    expect(captureMock).not.toHaveBeenCalled();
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

  it("honors a browser privacy signal even with stored permission", async () => {
    Object.defineProperty(navigator, "doNotTrack", {
      configurable: true,
      value: "1",
    });
    try {
      AnalyticsService.track("private_event");
      await AnalyticsService.initialize();
      expect(captureMock).not.toHaveBeenCalled();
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
    expect(captureMock).toHaveBeenCalledWith(
      "page_view",
      expect.objectContaining({
        page_location:
          "https://buffaloprojects.com/jobs?utm_source=linkedin&utm_medium=social&utm_campaign=fall",
      }),
    );
    expect(JSON.stringify(captureMock.mock.calls)).not.toMatch(
      /private|secret|recovery/,
    );
  });

  it("records one view per navigation, including a return to an earlier route", () => {
    AnalyticsService.pageView("/jobs");
    AnalyticsService.pageView("/jobs");
    AnalyticsService.pageView("/events");
    AnalyticsService.pageView("/jobs");
    expect(captureMock).toHaveBeenCalledTimes(3);
  });

  it("shares one GA script across concurrent initialization and consent renewal", async () => {
    Object.assign(AnalyticsService, { initialized: false });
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
    const payload = captureMock.mock.calls[0]?.[1];
    expect(payload).not.toHaveProperty("value");
    expect(payload).not.toHaveProperty("currency");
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

    expect(captureMock).toHaveBeenCalledWith(
      "page_view",
      expect.objectContaining({
        page_location: `${window.location.origin}/`,
        page_path: "/",
      }),
    );
    const properties = captureMock.mock.calls[0]?.[1];
    expect(JSON.stringify(properties)).not.toContain("private-project");
    expect(JSON.stringify(properties)).not.toContain("private search");
  });

  it("falls back safely when a page-view path is not URL parseable", () => {
    AnalyticsService.pageView("http://[bad#private");

    expect(captureMock).toHaveBeenCalledWith(
      "page_view",
      expect.objectContaining({
        page_location: "/",
        page_path: "/",
      }),
    );
  });

  it("sends an identified event to both configured analytics clients", () => {
    const identifyMock = vi.fn();
    const gtagMock = vi.fn();
    Object.defineProperties(window, {
      gtag: { configurable: true, writable: true, value: gtagMock },
      posthog: {
        configurable: true,
        writable: true,
        value: { capture: captureMock, identify: identifyMock },
      },
    });

    AnalyticsService.identify("builder-42", {
      role: "serial",
      projectCount: 3,
    });
    AnalyticsService.track("project_opened", { projectId: "private-id" });

    expect(gtagMock).toHaveBeenCalledWith(
      "config",
      expect.any(String),
      expect.objectContaining({ user_id: "builder-42" }),
    );
    expect(identifyMock).toHaveBeenCalledWith("builder-42", {
      role: "serial",
      projectCount: 3,
    });
    expect(captureMock).toHaveBeenCalledWith(
      "project_opened",
      expect.objectContaining({
        projectId: "private-id",
        userId: "builder-42",
      }),
    );
  });

  it("flushes events queued before initialization after GA becomes available", async () => {
    const previous = {
      enabled: process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"],
      analyticsId: process.env["NEXT_PUBLIC_ANALYTICS_ID"],
    };
    try {
      process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
      process.env["NEXT_PUBLIC_ANALYTICS_ID"] = "G-TEST";
      Object.assign(AnalyticsService, { initialized: false, queue: [] });
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: true,
      });

      AnalyticsService.track("queued_event", { value: 7 });
      await AnalyticsService.initialize();

      expect(document.querySelector('script[src*="G-TEST"]')).not.toBeNull();
      expect(window.gtag).toBeTypeOf("function");
      const eventCall = (window.dataLayer ?? [])
        .map((entry) => Array.from(entry as ArrayLike<unknown>))
        .find(([name]) => name === "event");
      expect(eventCall).toEqual([
        "event",
        "queued_event",
        expect.objectContaining({ value: 7 }),
      ]);
    } finally {
      if (previous.enabled === undefined) {
        delete process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"];
      } else {
        process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = previous.enabled;
      }
      if (previous.analyticsId === undefined) {
        delete process.env["NEXT_PUBLIC_ANALYTICS_ID"];
      } else {
        process.env["NEXT_PUBLIC_ANALYTICS_ID"] = previous.analyticsId;
      }
    }
  });

  it("records conversion and timing metadata through the normal event path", () => {
    AnalyticsService.trackConversion("signup", 25, { source: "invite" });
    AnalyticsService.trackTiming("map", "load", 320);

    expect(captureMock).toHaveBeenNthCalledWith(
      1,
      "conversion_signup",
      expect.objectContaining({
        value: 25,
        currency: "USD",
        source: "invite",
      }),
    );
    expect(captureMock).toHaveBeenNthCalledWith(
      2,
      "timing_complete",
      expect.objectContaining({
        category: "map",
        variable: "load",
        time: 320,
        label: "map_load",
      }),
    );
  });

  it("routes tool, AI, feature, and error helpers through one event contract", () => {
    const setUserPropertiesMock = vi.fn();
    const startRecordingMock = vi.fn();
    const stopRecordingMock = vi.fn();
    const resetMock = vi.fn();
    const optOutMock = vi.fn();
    Object.defineProperty(window, "posthog", {
      configurable: true,
      writable: true,
      value: {
        capture: captureMock,
        people: { set: setUserPropertiesMock },
        startSessionRecording: startRecordingMock,
        stopSessionRecording: stopRecordingMock,
        reset: resetMock,
        opt_out_capturing: optOutMock,
      },
    });

    AnalyticsService.trackToolUsage("map", "open", { source: "home" });
    AnalyticsService.trackAI("suggest", "projects", { count: 2 });
    AnalyticsService.trackFeature("new-map", false);
    AnalyticsService.trackError(new Error("network failed"), {
      route: "/",
    });
    AnalyticsService.setUserProperties({ organization: "Buffalo" });
    AnalyticsService.startSessionRecording();
    AnalyticsService.stopSessionRecording();
    AnalyticsService.reset();

    expect(captureMock).toHaveBeenCalledWith(
      "tool_open",
      expect.objectContaining({ tool: "map", source: "home" }),
    );
    expect(captureMock).toHaveBeenCalledWith(
      "ai_suggest",
      expect.objectContaining({ section: "projects", count: 2 }),
    );
    expect(captureMock).toHaveBeenCalledWith(
      "feature_usage",
      expect.objectContaining({ feature: "new-map", used: false }),
    );
    expect(captureMock).toHaveBeenCalledWith(
      "error",
      expect.objectContaining({
        message: "network failed",
        context: { route: "/" },
      }),
    );
    expect(setUserPropertiesMock).toHaveBeenCalledWith({
      organization: "Buffalo",
    });
    expect(startRecordingMock).toHaveBeenCalledOnce();
    expect(stopRecordingMock).toHaveBeenCalledOnce();
    expect(resetMock).toHaveBeenCalledOnce();
  });

  it("handles disabled and offline initialization without claiming readiness", async () => {
    const previousEnabled = process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"];
    try {
      process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "false";
      Object.assign(AnalyticsService, { initialized: false, queue: [] });
      await AnalyticsService.initialize();
      expect((AnalyticsService as { initialized: boolean }).initialized).toBe(
        false,
      );

      process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: false,
      });
      await AnalyticsService.initialize();
      expect((AnalyticsService as { initialized: boolean }).initialized).toBe(
        false,
      );
    } finally {
      if (previousEnabled === undefined) {
        delete process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"];
      } else {
        process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = previousEnabled;
      }
      Object.defineProperty(window.navigator, "onLine", {
        configurable: true,
        value: true,
      });
    }
  });

  it("retains an identity queued before initialization and tolerates absent clients", () => {
    Object.assign(AnalyticsService, { initialized: false, queue: [] });
    AnalyticsService.identify("queued-builder");
    expect((AnalyticsService as { userId: string | null }).userId).toBe(
      "queued-builder",
    );

    Object.defineProperty(window, "posthog", {
      configurable: true,
      writable: true,
      value: undefined,
    });
    AnalyticsService.setUserProperties({ organization: "Buffalo" });
    AnalyticsService.reset();
    expect((AnalyticsService as { userId: string | null }).userId).toBeNull();
  });

  it("removes a failed GA script and protects event delivery failures", async () => {
    const previous = {
      enabled: process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"],
      posthogKey: process.env["NEXT_PUBLIC_POSTHOG_KEY"],
    };
    try {
      process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
      process.env["NEXT_PUBLIC_POSTHOG_KEY"] = "";
      Object.assign(AnalyticsService, { initialized: false, queue: [] });
      await AnalyticsService.initialize();
      const script = document.querySelector("script[src*='googletagmanager']");
      expect(script).not.toBeNull();
      script?.dispatchEvent(new Event("error"));
      expect(window.gtag).toBeUndefined();

      const throwingGtag = vi.fn(() => {
        throw new Error("gtag unavailable");
      });
      Object.defineProperty(window, "gtag", {
        configurable: true,
        writable: true,
        value: throwingGtag,
      });
      expect(() =>
        AnalyticsService.track("safe_failure", { value: 1 }),
      ).not.toThrow();
    } finally {
      if (previous.enabled === undefined) {
        delete process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"];
      } else {
        process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = previous.enabled;
      }
      if (previous.posthogKey === undefined) {
        delete process.env["NEXT_PUBLIC_POSTHOG_KEY"];
      } else {
        process.env["NEXT_PUBLIC_POSTHOG_KEY"] = previous.posthogKey;
      }
    }
  });

  it("persists and clears consent while exposing unset, granted, and denied states", () => {
    const optOutMock = vi.fn();
    Object.defineProperty(window, "posthog", {
      configurable: true,
      writable: true,
      value: { capture: captureMock, opt_out_capturing: optOutMock },
    });
    localStorage.removeItem("buffalo-analytics-consent");
    expect(AnalyticsService.getConsentState()).toBe("unset");
    AnalyticsService.setConsent(false);
    expect(AnalyticsService.getConsentState()).toBe("denied");
    expect(optOutMock).toHaveBeenCalledOnce();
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

  it("continues consent changes when browser storage cannot be written", () => {
    const optOutMock = vi.fn();
    Object.defineProperty(window, "posthog", {
      configurable: true,
      writable: true,
      value: { capture: captureMock, opt_out_capturing: optOutMock },
    });
    const setItemMock = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("storage unavailable");
      });

    AnalyticsService.setConsent(false);

    expect(optOutMock).toHaveBeenCalledOnce();
    setItemMock.mockRestore();
  });
});
