"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { CENSUS_ENDPOINT, type CensusPing as Ping } from "./policy";

import { isLikelyBot } from "@/lib/botTraffic";
import { getStoredAnalyticsConsent } from "@/services/analyticsConsent";
import {
  analyticsPrivacySignal,
  isAnalyticsHostAllowed,
} from "@/services/analyticsPolicy";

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
  return ping;
}

function send(ping: Ping) {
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

  useEffect(() => {
    if (!censusAllowed()) {
      return;
    }
    const ping = loaded.current
      ? { p: pathname }
      : firstPing(pathname, document.referrer, window.location.origin);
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
