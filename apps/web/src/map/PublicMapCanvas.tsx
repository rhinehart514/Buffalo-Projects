"use client";

import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  buildPublicMapFeatureCollections,
  publicMapMarkerImageId,
} from "./mapGeometry";
import styles from "./PublicMapCanvas.module.css";
import type { PublicMapBounds, PublicMapItem } from "./types";

import { PUBLIC_EDITORIAL } from "@/tokens";

import "maplibre-gl/dist/maplibre-gl.css";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const OPPORTUNITIES_SOURCE = "buffalo-address-opportunities";
const ANCHORS_SOURCE = "buffalo-place-anchors";
const AREAS_SOURCE = "buffalo-approximate-areas";
const BUFFALO_NEIGHBORHOODS_SOURCE = "buffalo-planning-neighborhoods";
const BUFFALO_NEIGHBORHOODS_URL = "/api/map/neighborhoods";
const MAP_INK = PUBLIC_EDITORIAL.ink;
const MAP_BLUE = PUBLIC_EDITORIAL.accent;
const MAP_PALE = PUBLIC_EDITORIAL.canvas;
const MAP_EVENT = PUBLIC_EDITORIAL.map.event;
const BUFFALO_CAMERA = {
  center: [-78.8736, 42.9145] as [number, number],
  zoom: 12.45,
  pitch: 42,
  bearing: -12,
};

function tuneBasemap(map: MapLibreMap): void {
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

function addBuffaloGeography(map: MapLibreMap): void {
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
      "text-size": ["interpolate", ["linear"], ["zoom"], 11.2, 9, 14, 11],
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

function createSelectionPopup(
  map: MapLibreMap,
  item: PublicMapItem,
): maplibregl.Popup | null {
  if (!item.geometry) {
    return null;
  }
  const content = document.createElement("div");
  const title = document.createElement("strong");
  const location = document.createElement("span");
  title.textContent = item.title;
  location.textContent = item.geometry.label;
  content.append(title, location);
  return new maplibregl.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 22,
    className: "bp-selected-popup",
  })
    .setLngLat([...item.geometry.coordinates] as [number, number])
    .setDOMContent(content)
    .addTo(map);
}

function focusMapItem(map: MapLibreMap, item: PublicMapItem): void {
  if (!item.geometry) {
    return;
  }
  const isNarrow = window.matchMedia("(max-width: 639px)").matches;
  map.easeTo({
    center: [...item.geometry.coordinates] as [number, number],
    zoom: Math.max(
      map.getZoom(),
      item.geometry.precision === "address" ? 13.25 : 11.2,
    ),
    duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 560,
    padding: isNarrow
      ? { top: 72, right: 36, bottom: 330, left: 36 }
      : { top: 76, right: 410, bottom: 110, left: 72 },
  });
}

export function PublicMapCanvas({
  items,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
  onReady,
  onUnavailable,
  onViewportChange,
}: {
  items: readonly PublicMapItem[];
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onReady: () => void;
  onUnavailable: () => void;
  onViewportChange: (bounds: PublicMapBounds) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const selectedPopupRef = useRef<maplibregl.Popup | null>(null);
  const logoMarkersRef = useRef<maplibregl.Marker[]>([]);
  const logoMarkerElementsRef = useRef(new Map<string, HTMLButtonElement>());
  const [styleReady, setStyleReady] = useState(false);
  const itemsRef = useRef(items);
  const selectedIdRef = useRef(selectedId);
  const selectRef = useRef(onSelect);
  const hoverRef = useRef(onHover);
  const viewportRef = useRef(onViewportChange);
  const featureCollections = useMemo(
    () => buildPublicMapFeatureCollections(items, selectedId, hoveredId),
    [hoveredId, items, selectedId],
  );
  const logoFeatureCollections = useMemo(
    () => buildPublicMapFeatureCollections(items, null, null),
    [items],
  );
  const dataRef = useRef(featureCollections);

  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    hoverRef.current = onHover;
  }, [onHover]);

  useEffect(() => {
    viewportRef.current = onViewportChange;
  }, [onViewportChange]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    dataRef.current = featureCollections;
    const map = mapRef.current;
    if (!map) {
      return;
    }
    for (const [sourceId, data] of [
      [OPPORTUNITIES_SOURCE, featureCollections.opportunities],
      [ANCHORS_SOURCE, featureCollections.anchors],
      [AREAS_SOURCE, featureCollections.areas],
    ] as const) {
      const source = map.getSource(sourceId);
      if (source instanceof maplibregl.GeoJSONSource) {
        void source.setData(data);
      }
    }
  }, [featureCollections]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) {
      return;
    }
    logoMarkersRef.current.forEach((marker) => marker.remove());
    logoMarkersRef.current = [];
    const markerElements = new Map<string, HTMLButtonElement>();
    logoMarkerElementsRef.current = markerElements;
    const sourceByImageId = new Map(
      items.flatMap((item) =>
        item.markerImage
          ? [
              [
                publicMapMarkerImageId(item.markerImage.src),
                item.markerImage.src,
              ] as const,
            ]
          : [],
      ),
    );
    const visibilityEntries: Array<{
      element: HTMLButtonElement;
      persistent: boolean;
    }> = [];
    for (const feature of [
      ...logoFeatureCollections.opportunities.features,
      ...logoFeatureCollections.anchors.features,
      ...logoFeatureCollections.areas.features,
    ]) {
      const imageSource = sourceByImageId.get(feature.properties.markerImage);
      const element = document.createElement("button");
      const artwork = document.createElement("span");
      const signal = document.createElement("span");
      element.type = "button";
      element.className = styles["logoMarker"] ?? "";
      element.dataset["mapItemId"] = feature.id;
      element.dataset["kind"] = feature.properties.kind;
      element.dataset["precision"] = feature.properties.precision;
      element.dataset["selected"] =
        feature.id === selectedIdRef.current ? "true" : "false";
      element.dataset["hovered"] = "false";
      element.style.setProperty(
        "--marker-index",
        String(Math.min(visibilityEntries.length, 9)),
      );
      element.setAttribute("aria-label", `${feature.properties.title} on map`);
      artwork.className = styles["markerArtwork"] ?? "";
      signal.className = styles["markerSignal"] ?? "";
      signal.setAttribute("aria-hidden", "true");
      if (imageSource) {
        const image = document.createElement("img");
        image.src = imageSource;
        image.alt = "";
        image.decoding = "async";
        artwork.append(image);
      } else {
        const initials = document.createElement("span");
        initials.className = styles["markerInitials"] ?? "";
        initials.textContent = feature.properties.initials;
        initials.setAttribute("aria-hidden", "true");
        artwork.append(initials);
      }
      element.append(artwork, signal);
      if (feature.properties.kind === "venue") {
        const placeLabel = document.createElement("span");
        placeLabel.className = styles["markerPlaceLabel"] ?? "";
        placeLabel.textContent = "469";
        placeLabel.setAttribute("aria-hidden", "true");
        element.append(placeLabel);
      }
      if (feature.properties.count > 1) {
        const count = document.createElement("span");
        count.className = styles["markerCount"] ?? "";
        count.textContent = String(feature.properties.count);
        count.setAttribute("aria-hidden", "true");
        element.append(count);
      }
      element.addEventListener("click", () => selectRef.current(feature.id));
      element.addEventListener("mouseenter", () =>
        hoverRef.current(feature.id),
      );
      element.addEventListener("mouseleave", () => hoverRef.current(null));
      element.addEventListener("focus", () => hoverRef.current(feature.id));
      element.addEventListener("blur", () => hoverRef.current(null));
      const marker = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([...feature.geometry.coordinates] as [number, number])
        .addTo(map);
      logoMarkersRef.current.push(marker);
      markerElements.set(feature.id, element);
      visibilityEntries.push({
        element,
        persistent:
          feature.properties.kind === "venue" ||
          feature.properties.kind === "cohort",
      });
    }
    const syncVisibility = () => {
      const showOpportunities = map.getZoom() > 10;
      visibilityEntries.forEach(({ element, persistent }) => {
        element.hidden = !persistent && !showOpportunities;
      });
    };
    syncVisibility();
    map.on("zoom", syncVisibility);
    return () => {
      map.off("zoom", syncVisibility);
      logoMarkersRef.current.forEach((marker) => marker.remove());
      logoMarkersRef.current = [];
      markerElements.clear();
    };
  }, [items, logoFeatureCollections, styleReady]);

  useEffect(() => {
    for (const [id, element] of logoMarkerElementsRef.current) {
      element.dataset["selected"] = String(id === selectedId);
      element.dataset["hovered"] = String(id === hoveredId);
    }
  }, [hoveredId, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    const selected = items.find((item) => item.id === selectedId);
    selectedPopupRef.current?.remove();
    selectedPopupRef.current = null;
    if (!map || !selected?.geometry) {
      return;
    }
    focusMapItem(map, selected);
    selectedPopupRef.current = createSelectionPopup(map, selected);
    return () => {
      selectedPopupRef.current?.remove();
      selectedPopupRef.current = null;
    };
  }, [items, selectedId]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }
    const capabilityProbe = document.createElement("canvas");
    if (!capabilityProbe.getContext("webgl2")) {
      onUnavailable();
      return;
    }
    let map: MapLibreMap;
    try {
      const isNarrow = window.matchMedia("(max-width: 840px)").matches;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE_URL,
        center: BUFFALO_CAMERA.center,
        zoom: reduceMotion
          ? isNarrow
            ? 12.05
            : BUFFALO_CAMERA.zoom
          : isNarrow
            ? 11.8
            : BUFFALO_CAMERA.zoom - 0.35,
        pitch: reduceMotion
          ? isNarrow
            ? 28
            : BUFFALO_CAMERA.pitch
          : isNarrow
            ? 20
            : BUFFALO_CAMERA.pitch - 10,
        bearing: reduceMotion
          ? BUFFALO_CAMERA.bearing
          : BUFFALO_CAMERA.bearing + 4,
        minZoom: 7.5,
        maxZoom: 17,
        maxPitch: 55,
        attributionControl: false,
        cooperativeGestures: true,
      });
    } catch {
      onUnavailable();
      return;
    }
    mapRef.current = map;
    map.addControl(
      new maplibregl.NavigationControl({
        showCompass: true,
        visualizePitch: true,
      }),
      "bottom-right",
    );
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: "Buffalo Projects",
      }),
      "bottom-right",
    );
    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 88, unit: "imperial" }),
      "bottom-left",
    );

    const publishViewport = () => {
      const bounds = map.getBounds();
      viewportRef.current({
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      });
    };
    map.on("moveend", publishViewport);

    void map.once("style.load", () => {
      {
        tuneBasemap(map);
        try {
          addBuffaloGeography(map);
        } catch (error) {
          console.warn("Buffalo neighborhood geography could not load", error);
        }
        map.addSource(OPPORTUNITIES_SOURCE, {
          type: "geojson",
          data: dataRef.current.opportunities,
          cluster: true,
          clusterMaxZoom: 10,
          clusterRadius: 26,
        });
        map.addSource(ANCHORS_SOURCE, {
          type: "geojson",
          data: dataRef.current.anchors,
        });
        map.addSource(AREAS_SOURCE, {
          type: "geojson",
          data: dataRef.current.areas,
        });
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
            "text-size": ["interpolate", ["linear"], ["zoom"], 8, 11, 14, 9],
            "text-font": ["Noto Sans Regular"],
            "text-allow-overlap": false,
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
            "circle-radius": [
              "step",
              ["get", "point_count"],
              17,
              10,
              21,
              40,
              26,
            ],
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
            "circle-color": [
              "match",
              ["get", "kind"],
              "event",
              MAP_EVENT,
              MAP_BLUE,
            ],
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
            "text-size": 8.5,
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
            "circle-radius": 7.5,
            "circle-stroke-color": MAP_BLUE,
            "circle-stroke-width": 1,
            "circle-translate": [13, -12],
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
            "text-size": 9,
            "text-font": ["Noto Sans Regular"],
            "text-offset": [1.45, -1.28],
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
        map.on("click", "clusters", (event: MapLayerMouseEvent) => {
          const cluster = event.features?.[0];
          const clusterId = cluster?.properties?.["cluster_id"] as
            | number
            | undefined;
          if (clusterId === undefined) {
            return;
          }
          const source = map.getSource(OPPORTUNITIES_SOURCE);
          if (!(source instanceof maplibregl.GeoJSONSource)) {
            return;
          }
          void source.getClusterExpansionZoom(clusterId).then((zoom) => {
            map.easeTo({
              center: event.lngLat,
              zoom,
              duration: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? 0
                : 420,
            });
          });
        });
        for (const layer of ["address-opportunities", "place-anchors"]) {
          map.on("click", layer, (event) => {
            const id = event.features?.[0]?.properties?.["id"] as
              | string
              | undefined;
            if (id) {
              selectRef.current(id);
            }
          });
        }
        map.on("click", "approximate-areas", (event) => {
          const feature = event.features?.[0];
          const id = feature?.properties?.["id"] as string | undefined;
          if (id) {
            selectRef.current(id);
          }
        });

        const popup = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 14,
          className: "bp-map-popup",
        });
        let hovered: { source: string; id: string | number } | null = null;
        const interactiveLayers = [
          { id: "clusters", source: OPPORTUNITIES_SOURCE },
          { id: "address-opportunities", source: OPPORTUNITIES_SOURCE },
          { id: "place-anchors", source: ANCHORS_SOURCE },
          { id: "approximate-areas", source: AREAS_SOURCE },
        ] as const;
        for (const layer of interactiveLayers) {
          map.on("mouseenter", layer.id, (event) => {
            map.getCanvas().style.cursor = "pointer";
            const feature = event.features?.[0];
            if (!feature) {
              return;
            }
            const itemId = feature.properties?.["id"] as string | undefined;
            if (itemId) {
              hoverRef.current(itemId);
            }
            if (feature.id !== undefined && layer.id !== "clusters") {
              hovered = { source: layer.source, id: feature.id };
              map.setFeatureState(hovered, { hover: true });
            }
            if (layer.id === "clusters") {
              return;
            }
            const title = feature.properties?.["title"] as string | undefined;
            const location = feature.properties?.["locationLabel"] as
              | string
              | undefined;
            const count = feature.properties?.["count"] as number | undefined;
            const jobs = feature.properties?.["jobCount"] as number | undefined;
            const events = feature.properties?.["eventCount"] as
              | number
              | undefined;
            const contents = [
              jobs
                ? `${jobs.toLocaleString("en-US")} ${jobs === 1 ? "job" : "jobs"}`
                : null,
              events
                ? `${events.toLocaleString("en-US")} ${events === 1 ? "event" : "events"}`
                : null,
            ].filter((value): value is string => Boolean(value));
            const label =
              count && count > 1 && contents.length
                ? `${contents.join(" · ")} in ${location ?? "this area"}`
                : `${title ?? "Local result"} - ${location ?? "Location from source"}`;
            popup.setLngLat(event.lngLat).setText(label).addTo(map);
          });
          map.on("mouseleave", layer.id, () => {
            map.getCanvas().style.cursor = "";
            hoverRef.current(null);
            if (hovered) {
              map.setFeatureState(hovered, { hover: false });
              hovered = null;
            }
            popup.remove();
          });
        }
        const initiallySelected = itemsRef.current.find(
          (item) => item.id === selectedIdRef.current,
        );
        if (initiallySelected) {
          focusMapItem(map, initiallySelected);
          selectedPopupRef.current = createSelectionPopup(
            map,
            initiallySelected,
          );
        } else if (
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          map.easeTo({
            center: BUFFALO_CAMERA.center,
            zoom: window.matchMedia("(max-width: 840px)").matches
              ? 12.05
              : BUFFALO_CAMERA.zoom,
            pitch: window.matchMedia("(max-width: 840px)").matches
              ? 28
              : BUFFALO_CAMERA.pitch,
            bearing: BUFFALO_CAMERA.bearing,
            duration: 1_050,
            easing: (value) => 1 - Math.pow(1 - value, 3),
          });
        }
        setStyleReady(true);
        onReady();
        publishViewport();
      }
    });
    map.on("error", (event) => {
      if (!map.isStyleLoaded() && event.error) {
        onUnavailable();
      }
    });

    return () => {
      selectedPopupRef.current?.remove();
      selectedPopupRef.current = null;
      map.off("moveend", publishViewport);
      map.remove();
      mapRef.current = null;
    };
  }, [onReady, onUnavailable]);

  return <div ref={containerRef} style={{ height: "100%", width: "100%" }} />;
}
