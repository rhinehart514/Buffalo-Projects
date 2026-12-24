import { MAP_PATH } from "@/search/view";

/**
 * The addresses the map answered at `/` before it moved to /map (12/10): a
 * search (`?q=`, the WebSite SearchAction until then), a layer, a pick,
 * Saved, the old Tuesday nights tab, the stress data toggle. Any of them on `/` is the map's.
 */
const MAP_PARAMS = ["q", "layers", "item", "saved", "cohorts", "data"] as const;

/** `/?q=…` and every other old map address, on /map with its query intact. */
export function mapMoveRedirect(url: URL): URL | null {
  if (url.pathname !== "/") {
    return null;
  }
  if (!MAP_PARAMS.some((param) => url.searchParams.has(param))) {
    return null;
  }
  const destination = new URL(url.href);
  destination.pathname = MAP_PATH;
  return destination;
}
