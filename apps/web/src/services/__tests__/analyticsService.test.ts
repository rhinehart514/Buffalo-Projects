import { beforeEach, describe, expect, it, vi } from "vitest";

const captureMock = vi.fn();

import AnalyticsService from "../analyticsService";

describe("AnalyticsService page views", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "posthog", {
      configurable: true,
      writable: true,
      value: { capture: captureMock },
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
    });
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
