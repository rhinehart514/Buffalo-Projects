"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import AnalyticsService from "@/services/analyticsService";

function outboundKind(pathname: string): string {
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
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin === window.location.origin) {
        return;
      }
      AnalyticsService.track("outbound_click", {
        destination_host: destination.hostname,
        link_kind: outboundKind(window.location.pathname),
        source_path: window.location.pathname,
      });
    }

    document.addEventListener("click", trackOutboundClick);
    return () => document.removeEventListener("click", trackOutboundClick);
  }, []);

  return null;
}
