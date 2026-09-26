"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { readPublicMapView } from "./view";

const MAP_URL_CHANGE = "buffalo-map-url-change";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(MAP_URL_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(MAP_URL_CHANGE, onChange);
  };
}

function currentUrl() {
  return `${window.location.pathname}${window.location.search}`;
}

/** The browser URL owns map filters and selection, including Back navigation. */
export function usePublicMapUrl(
  serverPathname: string,
  serverSearchParams: URLSearchParams,
) {
  const serverUrl = `${serverPathname}${serverSearchParams.size ? `?${serverSearchParams}` : ""}`;
  const url = useSyncExternalStore(subscribe, currentUrl, () => serverUrl);
  const state = useMemo(() => {
    const parsed = new URL(url, "https://buffalo.local");
    const params = parsed.searchParams;
    return {
      pathname: parsed.pathname,
      params,
      view: readPublicMapView(parsed.pathname, params),
    };
  }, [url]);

  const write = useCallback((next: URL, mode: "push" | "replace") => {
    const destination = `${next.pathname}${next.search}${next.hash}`;
    if (mode === "push") {
      window.history.pushState(null, "", destination);
    } else {
      window.history.replaceState(null, "", destination);
    }
    window.dispatchEvent(new Event(MAP_URL_CHANGE));
  }, []);

  return { ...state, write };
}
