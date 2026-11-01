"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

import { getStoredAnalyticsConsent } from "@/services/analyticsConsent";
import {
  analyticsPageUrl,
  isAnalyticsHostAllowed,
} from "@/services/analyticsPolicy";

/** The event Vercel Web Analytics hands to `beforeSend`. */
interface VercelAnalyticsEvent {
  type: "pageview" | "event";
  url: string;
}

type VercelAnalyticsQueue = (...args: unknown[]) => void;

interface VercelAnalyticsWindow extends Window {
  va?: VercelAnalyticsQueue;
  vaq?: unknown[][];
}

type PrivacySignals = Pick<Navigator, "doNotTrack"> & {
  globalPrivacyControl?: boolean;
};

/** Global Privacy Control and Do Not Track turn the cookieless count off. */
export function hasPrivacySignal(signals: PrivacySignals): boolean {
  return signals.globalPrivacyControl === true || signals.doNotTrack === "1";
}

/**
 * Drops the event after a stored "no analytics" choice, and keeps only the
 * page path plus campaign tags so search text and tokens never leave the site.
 */
export function sanitizeVercelAnalyticsEvent(
  event: VercelAnalyticsEvent,
): VercelAnalyticsEvent | null {
  if (getStoredAnalyticsConsent() === "denied") {
    return null;
  }
  try {
    if (!isAnalyticsHostAllowed(event.url)) {
      return null;
    }
    return { ...event, url: analyticsPageUrl(event.url, event.url) };
  } catch {
    return null;
  }
}

/**
 * Cookieless page views through Vercel Web Analytics. Unlike Google Analytics
 * it sets no cookie, so it counts visitors who never answer the consent
 * banner; it stays off for anyone who declines or sends a privacy signal.
 * The script is served by Vercel once Web Analytics is enabled for the project.
 */
export function VercelWebAnalytics() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !isAnalyticsHostAllowed(window.location.href) ||
      hasPrivacySignal(navigator as PrivacySignals) ||
      getStoredAnalyticsConsent() === "denied"
    ) {
      return;
    }
    const windowRef = window as VercelAnalyticsWindow;
    windowRef.va =
      windowRef.va ??
      ((...args: unknown[]) => {
        (windowRef.vaq = windowRef.vaq ?? []).push(args);
      });
    windowRef.va("beforeSend", sanitizeVercelAnalyticsEvent);
    setEnabled(true);
  }, []);

  return enabled ? (
    <Script src="/_vercel/insights/script.js" strategy="afterInteractive" />
  ) : null;
}
