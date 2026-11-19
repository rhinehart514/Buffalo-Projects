import type { Map as MapLibreMap } from "maplibre-gl";

import { PUBLIC_EDITORIAL } from "@/tokens";

export const OPPORTUNITIES_SOURCE = "buffalo-address-opportunities";
export const ANCHORS_SOURCE = "buffalo-place-anchors";
export const AREAS_SOURCE = "buffalo-approximate-areas";
const BUFFALO_NEIGHBORHOODS_SOURCE = "buffalo-planning-neighborhoods";
const BUFFALO_NEIGHBORHOODS_URL = "/api/map/neighborhoods";
const MAP_INK = PUBLIC_EDITORIAL.ink;
const MAP_BLUE = PUBLIC_EDITORIAL.accent;
const MAP_PALE = PUBLIC_EDITORIAL.canvas;
const MAP_EVENT = PUBLIC_EDITORIAL.map.event;

export function tuneBasemap(map: MapLibreMap): void {
  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id.toLocaleLowerCase();
    if (layer.type === "background") {
      map.setPaintProperty(
        layer.id,
        "background-color",
        PUBLIC_EDITORIAL.map.land,
      );
      continue;
    }
    if (layer.type === "fill") {
      if (/water/.test(id)) {
        map.setPaintProperty(
          layer.id,
          "fill-color",
          PUBLIC_EDITORIAL.map.water,
        );
        map.setPaintProperty(layer.id, "fill-opacity", 0.96);
      } else if (/park|landcover|landuse|grass|wood/.test(id)) {
        map.setPaintProperty(layer.id, "fill-color", PUBLIC_EDITORIAL.map.park);
        map.setPaintProperty(layer.id, "fill-opacity", 0.76);
      } else if (/building/.test(id)) {
        map.setPaintProperty(
          layer.id,
          "fill-color",
          PUBLIC_EDITORIAL.map.building,
        );
        map.setPaintProperty(layer.id, "fill-opacity", 0.64);
      }
      continue;
    }
    if (layer.type === "line") {
      if (/water/.test(id)) {
        map.setPaintProperty(
          layer.id,
          "line-color",
          PUBLIC_EDITORIAL.map.water,
        );
      } else if (/road|street|highway|tunnel|bridge/.test(id)) {
        map.setPaintProperty(layer.id, "line-color", PUBLIC_EDITORIAL.map.road);
        map.setPaintProperty(layer.id, "line-opacity", 0.8);
      } else if (/boundary/.test(id)) {
        map.setPaintProperty(
          layer.id,
          "line-color",
          PUBLIC_EDITORIAL.map.boundary,
        );
        map.setPaintProperty(layer.id, "line-opacity", 0.5);
      }
      continue;
    }
    if (layer.type === "symbol") {
      if (/highway-shield|road_shield/.test(id)) {
        map.setLayoutProperty(layer.id, "visibility", "none");
        continue;
      }
      map.setPaintProperty(layer.id, "text-color", PUBLIC_EDITORIAL.map.label);
      map.setPaintProperty(
        layer.id,
        "text-halo-color",
        PUBLIC_EDITORIAL.map.halo,
      );
      map.setPaintProperty(layer.id, "text-halo-width", 1);
    }
  }
}

export function addBuffaloGeography(map: MapLibreMap): void {
  map.addSource(BUFFALO_NEIGHBORHOODS_SOURCE, {
    type: "geojson",
    data: BUFFALO_NEIGHBORHOODS_URL,
  });
  map.addLayer({
    id: "buffalo-neighborhood-fields",
    type: "fill",
    source: BUFFALO_NEIGHBORHOODS_SOURCE,
    minzoom: 10.5,
    paint: {
      "fill-color": PUBLIC_EDITORIAL.map.park,
      "fill-opacity": [
        "interpolate",
        ["linear"],
        ["zoom"],
        10.5,
        0.08,
        14,
        0.16,
      ],
    },
  });
  map.addLayer({
    id: "buffalo-neighborhood-edges",
    type: "line",
    source: BUFFALO_NEIGHBORHOODS_SOURCE,
    minzoom: 10.5,
    paint: {
      "line-color": PUBLIC_EDITORIAL.map.boundary,
      "line-opacity": [
        "interpolate",
        ["linear"],
        ["zoom"],
        10.5,
        0.3,
        14,
        0.58,
      ],
      "line-width": ["interpolate", ["linear"], ["zoom"], 10.5, 0.7, 14, 1.2],
    },
  });
  map.addLayer({
    id: "buffalo-neighborhood-labels",
    type: "symbol",
    source: BUFFALO_NEIGHBORHOODS_SOURCE,
    minzoom: 11.2,
    layout: {
      "text-field": ["get", "nbhdname"],
      "text-font": ["Noto Sans Regular"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 11.2, 11, 14, 12],
      "text-letter-spacing": 0.12,
      "text-padding": 8,
    },
    paint: {
      "text-color": PUBLIC_EDITORIAL.map.label,
      "text-halo-color": PUBLIC_EDITORIAL.map.halo,
      "text-halo-width": 1.5,
      "text-opacity": [
        "interpolate",
        ["linear"],
        ["zoom"],
        11.2,
        0.72,
        14,
        0.92,
      ],
    },
  });
}

export function addMapDataLayers(map: MapLibreMap): void {
  map.addLayer({
    id: "approximate-areas",
    type: "circle",
    source: AREAS_SOURCE,
    maxzoom: 14,
    paint: {
      "circle-color": PUBLIC_EDITORIAL.map.water,
      "circle-opacity": [
        "interpolate",
        ["linear"],
        ["zoom"],
        8,
        0.42,
        11,
        0.28,
        14,
        0.12,
      ],
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["get", "count"],
        1,
        10,
        25,
        15,
        500,
        24,
      ],
      "circle-stroke-color": [
        "match",
        ["get", "kind"],
        "event",
        MAP_EVENT,
        MAP_BLUE,
      ],
      "circle-stroke-opacity": [
        "case",
        ["get", "selected"],
        1,
        ["interpolate", ["linear"], ["zoom"], 8, 0.62, 14, 0.34],
      ],
      "circle-stroke-width": ["case", ["get", "selected"], 3, 1.25],
    },
  });
  map.addLayer({
    id: "approximate-area-count",
    type: "symbol",
    source: AREAS_SOURCE,
    maxzoom: 14,
    layout: {
      "text-field": ["to-string", ["get", "count"]],
      "text-size": ["interpolate", ["linear"], ["zoom"], 8, 12, 14, 11],
      "text-font": ["Noto Sans Regular"],
      "text-allow-overlap": false,
      visibility: "none",
    },
    paint: {
      "text-color": MAP_BLUE,
      "text-halo-color": MAP_PALE,
      "text-halo-width": 1.5,
    },
  });
  map.addLayer({
    id: "clusters",
    type: "circle",
    source: OPPORTUNITIES_SOURCE,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": MAP_BLUE,
      "circle-opacity": 0.14,
      "circle-radius": ["step", ["get", "point_count"], 17, 10, 21, 40, 26],
      "circle-stroke-color": MAP_BLUE,
      "circle-stroke-width": 1.5,
    },
  });
  map.addLayer({
    id: "cluster-count",
    type: "symbol",
    source: OPPORTUNITIES_SOURCE,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-size": 12,
      "text-font": ["Noto Sans Regular"],
    },
    paint: { "text-color": MAP_INK },
  });
  map.addLayer({
    id: "selected-address-ring",
    type: "circle",
    source: OPPORTUNITIES_SOURCE,
    filter: [
      "all",
      ["!", ["has", "point_count"]],
      ["==", ["get", "selected"], true],
    ],
    paint: {
      "circle-color": ["match", ["get", "kind"], "event", MAP_EVENT, MAP_BLUE],
      "circle-opacity": 0.12,
      "circle-radius": 18,
      "circle-stroke-color": [
        "match",
        ["get", "kind"],
        "event",
        MAP_EVENT,
        MAP_BLUE,
      ],
      "circle-stroke-width": 2,
    },
  });
  map.addLayer({
    id: "address-opportunities",
    type: "circle",
    source: OPPORTUNITIES_SOURCE,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": [
        "case",
        ["!=", ["get", "markerImage"], ""],
        "transparent",
        MAP_PALE,
      ],
      "circle-radius": [
        "case",
        ["boolean", ["feature-state", "hover"], false],
        17,
        ["get", "hovered"],
        16,
        ["get", "selected"],
        15,
        ["!=", ["get", "markerImage"], ""],
        14,
        12,
      ],
      "circle-stroke-color": [
        "match",
        ["get", "kind"],
        "event",
        MAP_INK,
        MAP_BLUE,
      ],
      "circle-stroke-width": [
        "case",
        ["!=", ["get", "markerImage"], ""],
        0,
        ["get", "selected"],
        3,
        1.5,
      ],
    },
  });
  map.addLayer({
    id: "address-opportunity-initials",
    type: "symbol",
    source: OPPORTUNITIES_SOURCE,
    filter: [
      "all",
      ["!", ["has", "point_count"]],
      ["==", ["get", "markerImage"], ""],
    ],
    layout: {
      "text-field": ["get", "initials"],
      // 11px is the type floor everywhere, the map included.
      "text-size": 11,
      "text-font": ["Noto Sans Regular"],
      "text-allow-overlap": true,
      "text-padding": 5,
    },
    paint: {
      "text-color": MAP_INK,
    },
  });
  map.addLayer({
    id: "address-opportunity-count-badge",
    type: "circle",
    source: OPPORTUNITIES_SOURCE,
    filter: [
      "all",
      ["!", ["has", "point_count"]],
      [">", ["get", "count"], 1],
      ["==", ["get", "markerImage"], ""],
    ],
    paint: {
      "circle-color": MAP_PALE,
      "circle-radius": 9,
      "circle-stroke-color": MAP_BLUE,
      "circle-stroke-width": 1,
      "circle-translate": [14, -13],
    },
  });
  map.addLayer({
    id: "address-opportunity-count",
    type: "symbol",
    source: OPPORTUNITIES_SOURCE,
    filter: [
      "all",
      ["!", ["has", "point_count"]],
      [">", ["get", "count"], 1],
      ["==", ["get", "markerImage"], ""],
    ],
    layout: {
      "text-field": ["to-string", ["get", "count"]],
      "text-size": 11,
      "text-font": ["Noto Sans Regular"],
      // Ems at 11px: lands on the badge translated 14px right, 13px up.
      "text-offset": [1.27, -1.18],
      "text-allow-overlap": false,
    },
    paint: {
      "text-color": MAP_BLUE,
      "text-halo-color": MAP_PALE,
      "text-halo-width": 2,
    },
  });
  map.addLayer({
    id: "place-anchor-ring",
    type: "circle",
    source: ANCHORS_SOURCE,
    paint: {
      "circle-color": MAP_BLUE,
      "circle-opacity": ["case", ["get", "selected"], 0.18, 0.08],
      "circle-radius": ["case", ["get", "selected"], 20, 15],
    },
  });
  map.addLayer({
    id: "place-anchors",
    type: "circle",
    source: ANCHORS_SOURCE,
    paint: {
      "circle-color": MAP_PALE,
      "circle-radius": [
        "case",
        ["boolean", ["feature-state", "hover"], false],
        17,
        ["get", "hovered"],
        17,
        ["get", "selected"],
        16,
        15,
      ],
      "circle-stroke-color": MAP_BLUE,
      "circle-stroke-width": 3,
    },
  });
  for (const [suffix, translate] of [
    ["northwest", [-4, -4]],
    ["northeast", [4, -4]],
    ["southwest", [-4, 4]],
    ["southeast", [4, 4]],
  ] as const) {
    map.addLayer({
      id: `place-anchor-mark-${suffix}`,
      type: "circle",
      source: ANCHORS_SOURCE,
      paint: {
        "circle-color": MAP_BLUE,
        "circle-radius": 2.3,
        "circle-translate": [...translate],
      },
    });
  }
}
