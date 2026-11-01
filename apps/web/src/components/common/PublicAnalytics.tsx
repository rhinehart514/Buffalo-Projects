"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import {
  parseOutboundRequest,
  type OutboundRequest,
} from "@/lib/outboundLinks";
import AnalyticsService from "@/services/analyticsService";

/** Source outcomes require a marked link through our counted listing route. */
function countedSource(
  anchor: HTMLAnchorElement,
  pageUrl: string,
): OutboundRequest | null {
  if (!anchor.dataset["outboundUrl"]) {
    return null;
  }
  try {
    const route = new URL(anchor.getAttribute("href") ?? "", pageUrl);
    const match = /^\/go\/([^/]+)\/([^/]+)$/.exec(route.pathname);
    if (route.origin !== new URL(pageUrl).origin || !match?.[1] || !match[2]) {
      return null;
    }
    return parseOutboundRequest(
      match[1],
      match[2],
      route.searchParams.get("to"),
    );
  } catch {
    return null;
  }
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
  try {
    const destination = new URL(
      anchor.dataset["outboundUrl"] ?? anchor.getAttribute("href") ?? "",
      pageUrl,
    );
    return (destination.protocol === "https:" ||
      destination.protocol === "http:") &&
      destination.origin !== new URL(pageUrl).origin
      ? destination
      : null;
  } catch {
    return null;
  }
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
      const source = countedSource(anchor, window.location.href);
      const properties = {
        destination_host: destination.hostname,
        link_kind: source ? `${source.kind}_source` : "external_link",
        source_path: new URL(pathname, window.location.href).pathname,
      };
      // Public slugs identify listings without copying arbitrary route or
      // destination query values into analytics. GA4 values have a short limit.
      if (source && /^[a-z0-9-]{1,100}$/.test(source.id)) {
        AnalyticsService.track("source_opened", {
          ...properties,
          source_id: source.id,
        });
        return;
      }
      AnalyticsService.track(
        source ? "source_opened" : "outbound_click",
        properties,
      );
    }

    document.addEventListener("click", trackOutboundClick);
    return () => document.removeEventListener("click", trackOutboundClick);
  }, [pathname]);

  return null;
}
