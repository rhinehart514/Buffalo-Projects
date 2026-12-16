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
  analyticsContentGroup,
  analyticsPageUrl,
  analyticsPrivacySignal,
  analyticsPrivatePath,
  isAnalyticsHostAllowed,
} from "./analyticsPolicy";
import type { ConversionType, TrackedEvent } from "./trackingPlan";

type AnalyticsProperties = Record<string, unknown>;
interface AnalyticsEvent {
  name: TrackedEvent;
  properties?: AnalyticsProperties;
  timestamp?: number;
}

type GtagFunction = (...args: unknown[]) => void;

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: GtagFunction;
}

const analyticsWindow: AnalyticsWindow | undefined =
  typeof window !== "undefined" ? (window as AnalyticsWindow) : undefined;

/** GA reads document.title and the address on every hit; a private page sends neither. */
function privatePageFields(): AnalyticsProperties {
  if (!analyticsWindow) {
    return {};
  }
  const { href, origin, pathname } = analyticsWindow.location;
  const shape = analyticsPrivatePath(pathname);
  return shape
    ? { page_location: analyticsPageUrl(href, origin), page_title: shape }
    : {};
}

const isBrowserOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

class AnalyticsService {
  private static initialized = false;
  private static queue: AnalyticsEvent[] = [];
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

  // The GA tag loads on its own, so setup is synchronous and runs once per
  // grant; callers still get a promise so they can send a view afterwards.
  static initialize(): Promise<void> {
    if (!this.canCollect() || this.initialized) {
      return Promise.resolve();
    }
    try {
      if (getAnalyticsConfig().analyticsId) {
        this.initializeGA();
      }
      this.initialized = true;
      this.flushQueue();
    } catch (error) {
      logger.error("Failed to initialize analytics:", error);
    }
    return Promise.resolve();
  }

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
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: analyticsPageUrl(
        windowRef.location.href,
        windowRef.location.origin,
      ),
    });
  }

  /** Only events on the tracking plan (`trackingPlan.ts`) can be sent. */
  static track(eventName: TrackedEvent, properties?: AnalyticsProperties) {
    if (!this.canCollect()) {
      return;
    }
    const event: AnalyticsEvent = {
      name: eventName,
      properties: {
        ...properties,
        timestamp: Date.now(),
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

  private static sendEvent(event: AnalyticsEvent) {
    if (!this.canCollect()) {
      return;
    }
    try {
      if (analyticsWindow?.gtag) {
        analyticsWindow.gtag("event", event.name, {
          ...event.properties,
          ...privatePageFields(),
        });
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
    const pagePath = new URL(safePath, current.origin).pathname;
    this.track("page_view", {
      page_location: safePath,
      page_path: pagePath,
      content_group: analyticsContentGroup(pagePath),
      page_title: analyticsPrivatePath(pagePath) ?? (title || document.title),
      page_referrer: referrer,
    });
  }

  static trackConversion(
    type: ConversionType,
    value?: number,
    details?: AnalyticsProperties,
  ) {
    if (value === undefined) {
      this.track(`conversion_${type}`, details);
    } else {
      this.track(`conversion_${type}`, { value, currency: "USD", ...details });
    }
  }

  /**
   * GA4's recommended `sign_up` or `login`, with how the person came in. The
   * first sign-in of an account (created within the last minute) is sign_up.
   */
  static signedIn(
    method: string,
    user?: { metadata: { creationTime?: string } },
  ) {
    const created = Date.parse(user?.metadata.creationTime ?? "");
    const isNew = Number.isFinite(created) && Date.now() - created < 60_000;
    this.track(isNew ? "sign_up" : "login", { method });
  }

  private static flushQueue() {
    while (this.queue.length > 0) {
      const event = this.queue.shift();
      if (event) {
        this.sendEvent(event);
      }
    }
  }

  static getConsentState(): AnalyticsConsentState {
    return this.consentDenied ? "denied" : getStoredAnalyticsConsent();
  }

  static setConsent(granted: boolean) {
    const consentValue = granted ? "granted" : "denied";
    this.consentDenied = !granted;
    this.queue = [];
    this.lastPageView = null;

    // Store the choice for every measurement client, including storage failure.
    if (typeof window !== "undefined") {
      storeAnalyticsConsent(consentValue);
      document.documentElement.dataset["analyticsConsent"] = consentValue;
      window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGED_EVENT));
    }

    if (granted) {
      void this.initialize().then(() => {
        if (typeof window !== "undefined") {
          this.pageView(window.location.pathname);
        }
      });
    } else {
      this.initialized = false;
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
    }

    logger.log(`Analytics consent: ${consentValue}`);
  }
}

if (isProduction()) {
  const consent = AnalyticsService.getConsentState();
  if (consent === "granted") {
    void AnalyticsService.initialize();
  }
}

export default AnalyticsService;
