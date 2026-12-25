"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  CENSUS_ENDPOINT,
  CENSUS_WEEK_KEY,
  campaignLabel,
  weekReturn,
  isoWeekOf,
  type CensusPing as Ping,
} from "./policy";

import { isLikelyBot } from "@/lib/botTraffic";
import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  getStoredAnalyticsConsent,
} from "@/services/analyticsConsent";
import {
  analyticsPrivacySignal,
  isAnalyticsHostAllowed,
} from "@/services/analyticsPolicy";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/** The same promise as Analytics: off for a decline, GPC or Do Not Track. */
export function censusAllowed(): boolean {
  return (
    isAnalyticsHostAllowed(window.location.href) &&
    !analyticsPrivacySignal() &&
    getStoredAnalyticsConsent() !== "denied"
  );
}

/** The first page of a visit is a load not reached from our own site. */
export function firstPing(
  pathname: string,
  referrer: string,
  origin: string,
  search = "",
): Ping {
  let fromUs = false;
  try {
    fromUs = referrer !== "" && new URL(referrer).origin === origin;
  } catch {
    fromUs = false;
  }
  if (fromUs) {
    return { p: pathname };
  }
  const ping: Ping = { p: pathname, l: 1 };
  if (referrer) {
    ping.r = referrer;
  }
  const campaign = campaignLabel(search);
  if (campaign) {
    ping.c = campaign;
  }
  return ping;
}

/** Today in Buffalo, as the server counts days. */
function buffaloToday(): string {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: BUFFALO_TIME_ZONE,
  });
}

/**
 * Adds how this week relates to the last one counted, once a week, and
 * remembers this week. Storage that can't be read or written sends nothing.
 */
export function withWeek(ping: Ping, storage: Storage, today: string): Ping {
  try {
    const kind = weekReturn(storage.getItem(CENSUS_WEEK_KEY), today);
    if (!kind) {
      return ping;
    }
    storage.setItem(CENSUS_WEEK_KEY, isoWeekOf(today));
    return { ...ping, w: kind };
  } catch {
    return ping;
  }
}

/** Sent only once the page is shown, so a week is remembered only when counted. */
function send(page: Ping) {
  const ping = withWeek(page, localStorage, buffaloToday());
  const automated =
    navigator.webdriver === true || isLikelyBot(navigator.userAgent);
  const body = JSON.stringify(automated ? { ...ping, b: 1 } : ping);
  if (!navigator.sendBeacon?.(CENSUS_ENDPOINT, body)) {
    void fetch(CENSUS_ENDPOINT, {
      method: "POST",
      body,
      keepalive: true,
    }).catch(() => undefined);
  }
}

/**
 * One cookieless count per page view, sent once the page is actually shown
 * (a prerendered or background tab counts when it's opened).
 */
export function CensusPing() {
  const pathname = usePathname();
  const loaded = useRef(false);

  // Declining analytics also forgets the remembered week.
  useEffect(() => {
    function forgetOnDecline() {
      if (getStoredAnalyticsConsent() === "denied") {
        try {
          localStorage.removeItem(CENSUS_WEEK_KEY);
        } catch {
          // Nothing stored, or storage is off: nothing to forget.
        }
      }
    }
    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, forgetOnDecline);
    return () =>
      window.removeEventListener(
        ANALYTICS_CONSENT_CHANGED_EVENT,
        forgetOnDecline,
      );
  }, []);

  useEffect(() => {
    if (!censusAllowed()) {
      return;
    }
    const ping = loaded.current
      ? { p: pathname }
      : firstPing(
          pathname,
          document.referrer,
          window.location.origin,
          window.location.search,
        );
    loaded.current = true;
    if (document.visibilityState === "visible") {
      send(ping);
      return;
    }
    const onShow = () => {
      if (document.visibilityState === "visible") {
        document.removeEventListener("visibilitychange", onShow);
        send(ping);
      }
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [pathname]);

  return null;
}
