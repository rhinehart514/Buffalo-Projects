import type { PostHog } from "posthog-js";

import { isProduction } from "../utils/env";
import { logger } from "../utils/logger";

import { getAnalyticsConfig } from "./analyticsConfig";
import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  getStoredAnalyticsConsent,
  storeAnalyticsConsent,
  type AnalyticsConsentState,
} from "./analyticsConsent";
import {
  analyticsPageUrl,
  analyticsPrivacySignal,
  isAnalyticsHostAllowed,
} from "./analyticsPolicy";

type AnalyticsProperties = Record<string, unknown>;
type TimingProperties = {
  category: string;
  variable: string;
  time: number;
  label: string;
};

interface AnalyticsEvent {
  name: string;
  properties?: AnalyticsProperties;
  timestamp?: number;
}

interface UserProperties {
  role?:
    | "student"
    | "teacher"
    | "mentor"
    | "admin"
    | "first_time"
    | "serial"
    | "educator";
  organization?: string;
  projectCount?: number;
  classCode?: string;
}

type GtagFunction = (...args: unknown[]) => void;

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: GtagFunction;
  posthog?: PostHog;
}

const analyticsWindow: AnalyticsWindow | undefined =
  typeof window !== "undefined" ? (window as AnalyticsWindow) : undefined;

const isBrowserOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

class AnalyticsService {
  private static initialized = false;
  private static userId: string | null = null;
  private static queue: AnalyticsEvent[] = [];
  private static initialization: Promise<void> | null = null;
  private static initializationRevision = -1;
  private static consentRevision = 0;
  private static consentDenied = false;
  private static lastPageView: string | null = null;

  private static canCollect() {
    return (
      typeof window !== "undefined" &&
      isAnalyticsHostAllowed(window.location.href) &&
      !analyticsPrivacySignal() &&
      !isBrowserOffline() &&
      getAnalyticsConfig().enabled &&
      this.getConsentState() === "granted"
    );
  }

  // A single consent-scoped initialization is shared by concurrent callers.
  static async initialize() {
    if (!this.canCollect() || this.initialized) {
      return;
    }
    if (
      this.initialization &&
      this.initializationRevision === this.consentRevision
    ) {
      return this.initialization;
    }
    const revision = this.consentRevision;
    const pending = this.initializeClients(revision);
    this.initialization = pending;
    this.initializationRevision = revision;
    try {
      await pending;
    } finally {
      if (this.initialization === pending) {
        this.initialization = null;
      }
    }
  }

  private static async initializeClients(revision: number) {
    const config = getAnalyticsConfig();
    try {
      if (config.analyticsId) {
        this.initializeGA();
      }
      if (config.posthogKey) {
        await this.initializePostHog(revision);
      }
      if (revision !== this.consentRevision || !this.canCollect()) {
        return;
      }
      this.initialized = true;
      this.flushQueue();
    } catch (error) {
      logger.error("Failed to initialize analytics:", error);
    }
  }

  // Initialize Google Analytics
  private static initializeGA() {
    const windowRef = analyticsWindow;
    if (!windowRef || typeof document === "undefined") {
      logger.warn("Window not available; skipping GA initialization");
      return;
    }

    if (isBrowserOffline()) {
      logger.log("Skipping GA initialization while offline");
      return;
    }

    const config = getAnalyticsConfig();
    Reflect.set(windowRef, `ga-disable-${config.analyticsId}`, false);
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-buffalo-analytics="ga"]',
    );
    if (existingScript && windowRef.gtag) {
      windowRef.gtag("consent", "update", { analytics_storage: "granted" });
      windowRef.gtag("config", config.analyticsId, {
        send_page_view: false,
        user_id: this.userId,
        page_location: analyticsPageUrl(
          windowRef.location.href,
          windowRef.location.origin,
        ),
      });
      return;
    }
    const script = document.createElement("script");
    script.dataset["buffaloAnalytics"] = "ga";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${config.analyticsId}`;
    script.onerror = () => {
      logger.warn(
        "Google Analytics script blocked or failed to load; analytics disabled for this session",
      );
      script.remove();
      windowRef.gtag = undefined;
      this.initialized = false;
    };
    document.head.appendChild(script);

    windowRef.dataLayer = windowRef.dataLayer || [];
    windowRef.gtag = function gtag(..._args: unknown[]) {
      // Google parses the standard arguments object; a plain array looks
      // similar in DevTools but is silently ignored by the destination tag.
      windowRef.dataLayer?.push(arguments);
    };
    windowRef.gtag?.("js", new Date());
    windowRef.gtag?.("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    windowRef.gtag?.("config", config.analyticsId, {
      send_page_view: false,
      user_id: this.userId,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: analyticsPageUrl(
        windowRef.location.href,
        windowRef.location.origin,
      ),
    });
  }

  // Initialize PostHog
  private static async initializePostHog(revision: number) {
    const windowRef = analyticsWindow;
    if (!windowRef) {
      logger.warn("Window not available; skipping PostHog initialization");
      return;
    }

    if (isBrowserOffline()) {
      logger.log("Skipping PostHog initialization while offline");
      return;
    }

    const module: unknown = await import("posthog-js");
    if (revision !== this.consentRevision || !this.canCollect()) {
      return;
    }
    if (!module || typeof module !== "object" || !("default" in module)) {
      throw new Error("PostHog module failed to load");
    }

    const maybePosthog = (module as { default: unknown }).default;
    if (!AnalyticsService.isPosthogClient(maybePosthog)) {
      throw new Error("PostHog client is invalid");
    }

    const posthog = maybePosthog;

    const config = getAnalyticsConfig();

    posthog.init(config.posthogKey, {
      api_host: config.posthogHost,
      // Page views are emitted by pageView(), which strips query strings and
      // fragments. Automatic capture would otherwise send Map search/item
      // values through PostHog's $current_url properties.
      capture_pageview: false,
      capture_pageleave: false,
      autocapture: false,
      // Private Project plaintext and recovery keys must never enter replay.
      disable_session_recording: true,
      session_recording: {
        maskTextSelector: ".sensitive-data",
      },
    });

    posthog.opt_in_capturing({ captureEventName: false });
    windowRef.posthog = posthog;
  }

  private static isPosthogClient(value: unknown): value is PostHog {
    return (
      !!value &&
      typeof value === "object" &&
      "init" in value &&
      typeof (value as PostHog).init === "function" &&
      "identify" in value &&
      typeof (value as PostHog).identify === "function" &&
      "capture" in value &&
      typeof (value as PostHog).capture === "function"
    );
  }

  // Identify user
  static identify(userId: string, properties?: UserProperties) {
    if (!this.canCollect()) {
      return;
    }
    this.userId = userId;

    if (!this.initialized) {
      logger.warn("Analytics not initialized");
      return;
    }

    try {
      // Google Analytics
      if (analyticsWindow?.gtag) {
        const config = getAnalyticsConfig();
        analyticsWindow.gtag("config", config.analyticsId, {
          user_id: userId,
          send_page_view: false,
        });
      }

      // PostHog
      if (analyticsWindow?.posthog) {
        analyticsWindow.posthog.identify(userId, properties);
      }
    } catch (error) {
      logger.error("Failed to identify user:", error);
    }
  }

  // Track event
  static track(eventName: string, properties?: AnalyticsProperties) {
    if (!this.canCollect()) {
      return;
    }
    const event: AnalyticsEvent = {
      name: eventName,
      properties: {
        ...properties,
        timestamp: Date.now(),
        userId: this.userId,
      },
    };

    if (!this.initialized) {
      // Only events made with current permission enter this bounded buffer.
      if (this.queue.length < 100) {
        this.queue.push(event);
      }
      void this.initialize();
      return;
    }

    this.sendEvent(event);
  }

  // Send event to analytics services
  private static sendEvent(event: AnalyticsEvent) {
    if (!this.canCollect()) {
      return;
    }
    try {
      // Google Analytics
      if (analyticsWindow?.gtag) {
        analyticsWindow.gtag("event", event.name, {
          event_category: "engagement",
          event_label: event.properties?.["label"],
          value: event.properties?.["value"],
          ...event.properties,
        });
      }

      // PostHog
      if (analyticsWindow?.posthog) {
        analyticsWindow.posthog.capture(event.name, event.properties);
      }
    } catch (error) {
      logger.error("Failed to track event:", error);
    }
  }

  // Consecutive duplicate renders do not become additional page views.
  static pageView(path: string, title?: string) {
    if (!this.canCollect() || typeof window === "undefined") {
      return;
    }
    const current = window.location;
    const requested = analyticsPageUrl(path, current.origin);
    const safePath =
      requested === "/"
        ? "/"
        : new URL(requested).pathname === current.pathname
          ? analyticsPageUrl(current.href, current.origin)
          : requested;
    if (safePath === this.lastPageView) {
      return;
    }
    this.lastPageView = safePath;
    const referrer =
      typeof document !== "undefined" && document.referrer
        ? analyticsPageUrl(
            document.referrer.split("?")[0] ?? "",
            current.origin,
          )
        : undefined;
    this.track("page_view", {
      page_location: safePath,
      page_path: new URL(safePath, current.origin).pathname,
      page_title: title || document.title,
      page_referrer: referrer,
    });
  }

  // Track tool usage
  static trackToolUsage(
    toolName: string,
    action: string,
    details?: AnalyticsProperties,
  ) {
    this.track(`tool_${action}`, {
      tool: toolName,
      ...details,
    });
  }

  // Track AI interactions
  static trackAI(
    action: string,
    section?: string,
    details?: AnalyticsProperties,
  ) {
    this.track(`ai_${action}`, {
      section,
      ...details,
    });
  }

  // Track conversion events
  static trackConversion(
    type: string,
    value?: number,
    details?: AnalyticsProperties,
  ) {
    if (value === undefined) {
      this.track(`conversion_${type}`, details);
    } else {
      this.track(`conversion_${type}`, { value, currency: "USD", ...details });
    }
  }

  // Track errors
  static trackError(error: Error, context?: AnalyticsProperties) {
    this.track("error", {
      message: error.message,
      stack: error.stack,
      context,
    });
  }

  // Flush queued events
  private static flushQueue() {
    while (this.queue.length > 0) {
      const event = this.queue.shift();
      if (event) {
        this.sendEvent(event);
      }
    }
  }

  // Set user properties
  static setUserProperties(properties: UserProperties) {
    if (!this.canCollect()) {
      return;
    }
    if (analyticsWindow?.posthog) {
      analyticsWindow.posthog.people.set(properties);
    }
  }

  // Track timing
  static trackTiming(category: string, variable: string, time: number) {
    const payload: TimingProperties = {
      category,
      variable,
      time,
      label: `${category}_${variable}`,
    };
    this.track("timing_complete", payload);
  }

  // Track feature usage
  static trackFeature(featureName: string, used: boolean = true) {
    this.track("feature_usage", {
      feature: featureName,
      used,
    });
  }

  // Session recording control
  static startSessionRecording() {
    if (!this.canCollect()) {
      return;
    }
    if (analyticsWindow?.posthog) {
      analyticsWindow.posthog.startSessionRecording();
    }
  }

  static stopSessionRecording() {
    if (analyticsWindow?.posthog) {
      analyticsWindow.posthog.stopSessionRecording();
    }
  }

  // Reset analytics (on logout)
  static reset() {
    this.userId = null;

    if (analyticsWindow?.posthog) {
      analyticsWindow.posthog.reset();
    }
  }

  // Consent management
  static getConsentState(): AnalyticsConsentState {
    return this.consentDenied ? "denied" : getStoredAnalyticsConsent();
  }

  static setConsent(granted: boolean) {
    const consentValue = granted ? "granted" : "denied";
    this.consentRevision += 1;
    this.consentDenied = !granted;
    this.queue = [];
    this.lastPageView = null;

    // Store the choice for every measurement client, including storage failure.
    if (typeof window !== "undefined") {
      storeAnalyticsConsent(consentValue);
      document.documentElement.dataset["analyticsConsent"] = consentValue;
      window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGED_EVENT));
    }

    // Initialize or stop analytics based on consent
    if (granted) {
      void this.initialize().then(() => {
        if (typeof window !== "undefined") {
          this.pageView(window.location.pathname);
        }
      });
    } else {
      // Disable tracking
      this.initialized = false;
      this.userId = null;
      const id = getAnalyticsConfig().analyticsId;
      if (analyticsWindow) {
        Reflect.set(analyticsWindow, `ga-disable-${id}`, true);
        // Drop commands still waiting for the external script, retaining the
        // same array so an already-loaded tag keeps its instrumented push.
        analyticsWindow.dataLayer?.splice(0);
        analyticsWindow.gtag?.("consent", "update", {
          analytics_storage: "denied",
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
        });
      }
      if (analyticsWindow?.posthog) {
        analyticsWindow.posthog.opt_out_capturing();
      }
    }

    logger.log(`Analytics consent: ${consentValue}`);
  }
}

// Auto-initialize on import if in production and consent is granted
if (isProduction()) {
  const consent = AnalyticsService.getConsentState();
  if (consent === "granted") {
    void AnalyticsService.initialize();
  }
}

export default AnalyticsService;
