"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import AnalyticsService from "@/services/analyticsService";

function outboundKind(pathname: string) {
  if (pathname.startsWith("/jobs")) {
    return "job_source";
  }
  if (pathname.startsWith("/events")) {
    return "event_source";
  }
  if (pathname.startsWith("/guides")) {
    return "guide_source";
  }
  return "public_source";
}

/**
 * The off-site URL a click leads to, or null for an on-site link. Source links
 * route through /go/ for the cookieless counter and carry the listing's real
 * URL in `data-outbound-url`, so GA still records the true destination.
 */
export function outboundDestination(
  anchor: HTMLAnchorElement,
  pageUrl: string,
): URL | null {
  const destination = new URL(
    anchor.dataset["outboundUrl"] ?? anchor.getAttribute("href") ?? "",
    pageUrl,
  );
  return destination.origin === new URL(pageUrl).origin ? null : destination;
}

export function PublicAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (AnalyticsService.getConsentState() !== "granted") {
      return;
    }
    void AnalyticsService.initialize().then(() => {
      AnalyticsService.pageView(pathname);
    });
  }, [pathname]);

  useEffect(() => {
    function trackOutboundClick(event: MouseEvent) {
      if (AnalyticsService.getConsentState() !== "granted") {
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }
      const destination = outboundDestination(anchor, window.location.href);
      if (!destination) {
        return;
      }
      AnalyticsService.track("outbound_click", {
        destination_host: destination.hostname,
        link_kind: outboundKind(pathname),
        source_path: pathname,
      });
    }

    document.addEventListener("click", trackOutboundClick);
    return () => document.removeEventListener("click", trackOutboundClick);
  }, [pathname]);

  return null;
}
