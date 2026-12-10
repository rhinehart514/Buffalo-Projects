import type { PublicMapItem, PublicMapLayer, PublicMapView } from "./types";

/** Where the map lives since the home became the week (12/10). */
export const MAP_PATH = "/map";

const ALL_LAYERS: readonly PublicMapLayer[] = ["job", "event", "place"];

export function publicMapItemLayers(
  item: Pick<PublicMapItem, "kind" | "layers">,
): readonly PublicMapLayer[] {
  if (item.layers) {
    return item.layers;
  }
  switch (item.kind) {
    case "job":
      return ["job"];
    case "event":
      return ["event"];
    case "venue":
      return ["place"];
  }
}

function defaultLayers(pathname: string): PublicMapLayer[] {
  if (pathname === "/jobs" || pathname.startsWith("/jobs?")) {
    return ["job"];
  }
  if (pathname === "/events" || pathname.startsWith("/events?")) {
    return ["event"];
  }
  return [...ALL_LAYERS];
}

export function readPublicMapView(
  pathname: string,
  params: URLSearchParams,
): PublicMapView {
  const requestedLayers = params
    .get("layers")
    ?.split(",")
    .map((layer) => (layer === "venue" ? "place" : layer))
    .filter((layer): layer is PublicMapLayer =>
      ALL_LAYERS.includes(layer as PublicMapLayer),
    )
    .filter((layer, index, layers) => layers.indexOf(layer) === index);
  return {
    query: (params.get("q") ?? "").slice(0, 240),
    layers: requestedLayers?.length ? requestedLayers : defaultLayers(pathname),
    selectedId: params.get("item"),
  };
}
