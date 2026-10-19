import { useEffect, useRef } from "react";

import type { PublicMapLayer } from "./types";

import { analyticsChoiceHeaders } from "@/services/analyticsConsent";

/** How long the box must sit unchanged before its text counts as a search. */
export const DEMAND_SETTLE_MS = 1_500;
export const SEARCH_DEMAND_ENDPOINT = "/api/map/search/demand";

/**
 * Reports a settled type-to-filter search so it reaches search demand.
 * Typing filters the board locally and never calls `/api/map/search`; without
 * this, only explicit Asks were ever recorded. Each distinct text and layer
 * set is sent once per page visit. `paused` skips text an Ask already
 * recorded. Failures are ignored: measurement never touches the search.
 */
export function useSearchDemandBeacon(
  query: string,
  layers: readonly PublicMapLayer[],
  paused: boolean,
): void {
  const sent = useRef(new Set<string>());
  const text = query.trim().slice(0, 240);
  const layerKey = [...layers].sort().join(",");

  useEffect(() => {
    if (paused || text.length < 2 || !layerKey) {
      return;
    }
    const timer = setTimeout(() => {
      const key = `${text.toLowerCase()}|${layerKey}`;
      if (sent.current.has(key)) {
        return;
      }
      sent.current.add(key);
      try {
        void fetch(SEARCH_DEMAND_ENDPOINT, {
          method: "POST",
          keepalive: true,
          headers: {
            "Content-Type": "application/json",
            ...analyticsChoiceHeaders(),
          },
          body: JSON.stringify({ query: text, layers: layerKey.split(",") }),
        }).catch(() => undefined);
      } catch {
        // No fetch (or a synchronous failure): nothing to measure.
      }
    }, DEMAND_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [layerKey, paused, text]);
}
