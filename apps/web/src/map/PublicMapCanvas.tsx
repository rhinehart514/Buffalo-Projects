"use client";

import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  buildPublicMapFeatureCollections,
  publicMapMarkerImageId,
} from "./mapGeometry";
import styles from "./PublicMapCanvas.module.css";
import type {
  PublicMapBounds,
  PublicMapGeometry,
  PublicMapFieldItem,
  PublicMapTemporalFocus,
} from "./types";

import { PUBLIC_EDITORIAL } from "@/tokens";

import "maplibre-gl/dist/maplibre-gl.css";

maplibregl.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const MAP_READY_TIMEOUT_MS = 10_000;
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

function keepMarkerInsideMapFrame(
  map: MapLibreMap,
  element: HTMLButtonElement,
  coordinates: readonly [number, number],
): void {
  const point = map.project([...coordinates] as [number, number]);
  const container = map.getContainer();
  const halfWidth = Math.max(element.offsetWidth / 2, 24);
  const halfHeight = Math.max(element.offsetHeight / 2, 24);
  const edgeGap = 8;
  const contained =
    point.x >= halfWidth + edgeGap &&
    point.x <= container.clientWidth - halfWidth - edgeGap &&
    point.y >= halfHeight + edgeGap &&
    point.y <= container.clientHeight - halfHeight - edgeGap;

  element.dataset["edgeHidden"] = String(!contained);
  element.tabIndex = contained ? 0 : -1;
}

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
  item: PublicMapFieldItem,
  geometry: PublicMapGeometry,
  onOpenDetails: () => void,
  onClearSelection: () => void,
): maplibregl.Popup | null {
  const content = document.createElement("div");
  const heading = document.createElement("div");
  const artwork = document.createElement("span");
  const copy = document.createElement("span");
  const title = document.createElement("strong");
  const organization = document.createElement("small");
  const location = document.createElement("span");
  const action = document.createElement("button");
  const close = document.createElement("button");
  content.className = "bp-selection-card";
  heading.className = "bp-selection-card-heading";
  artwork.className = "bp-selection-card-artwork";
  copy.className = "bp-selection-card-copy";
  title.textContent = item.title;
  organization.textContent = item.organization;
  location.textContent = geometry.label;
  action.type = "button";
  action.className = "bp-selection-card-action";
  action.textContent =
    item.kind === "venue"
      ? "View place"
      : item.kind === "job"
        ? "View jobs"
        : item.kind === "event"
          ? "View event"
          : "View working room";
  action.addEventListener("click", (event) => {
    event.stopPropagation();
    onOpenDetails();
  });
  close.type = "button";
  close.className = "bp-selection-card-close";
  close.setAttribute("aria-label", "Clear map selection");
  close.textContent = "×";
  close.addEventListener("click", (event) => {
    event.stopPropagation();
    onClearSelection();
  });
  if (item.markerImage) {
    const image = document.createElement("img");
    image.src = item.markerImage.src;
    image.alt = "";
    artwork.append(image);
  } else {
    artwork.textContent = item.title
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();
  }
  copy.append(title, organization);
  heading.append(artwork, copy, close);
  content.append(heading, location, action);
  return new maplibregl.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 22,
    className: "bp-selected-popup",
  })
    .setLngLat([...geometry.coordinates] as [number, number])
    .setDOMContent(content)
    .addTo(map);
}

function focusMapItem(map: MapLibreMap, geometry: PublicMapGeometry): void {
  const isNarrow = window.matchMedia("(max-width: 639px)").matches;
  map.easeTo({
    center: [...geometry.coordinates] as [number, number],
    zoom: Math.max(
      map.getZoom(),
      geometry.precision === "address" ? 13.25 : 11.2,
    ),
    duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 560,
    padding: isNarrow
      ? { top: 48, right: 24, bottom: 96, left: 24 }
      : { top: 72, right: 48, bottom: 72, left: 48 },
  });
}

function mapGeometryLocationKey(geometry: PublicMapGeometry): string {
  return [
    geometry.precision,
    geometry.coordinates[0].toFixed(5),
    geometry.coordinates[1].toFixed(5),
    geometry.precision === "area" ? geometry.label : "",
  ].join(":");
}

function itemGeometries(
  item: PublicMapFieldItem | undefined,
): PublicMapGeometry[] {
  if (!item) {
    return [];
  }
  if (item.mapPlacements?.length) {
    return item.mapPlacements.map((placement) => placement.geometry);
  }
  return item.geometry ? [item.geometry] : [];
}

interface MapAreaGroup {
  key: string;
  geometry: PublicMapGeometry;
  members: Array<{ item: PublicMapFieldItem; count: number }>;
  jobCount: number;
  eventCount: number;
}

/**
 * Approximate geography stays one truthful map object, but that object should
 * still reveal the organizations and events it contains instead of becoming
 * an anonymous count bubble.
 */
function buildMapAreaGroups(
  items: readonly PublicMapFieldItem[],
): MapAreaGroup[] {
  const groups = new Map<string, MapAreaGroup>();

  for (const item of items) {
    const placements = item.mapPlacements?.length
      ? item.mapPlacements
      : item.geometry
        ? [
            {
              geometry: item.geometry,
              count: item.recordCount,
            },
          ]
        : [];

    for (const placement of placements) {
      if (placement.geometry.precision !== "area") {
        continue;
      }
      const key = mapGeometryLocationKey(placement.geometry);
      const existing = groups.get(key);
      const member = { item, count: placement.count };
      if (existing) {
        existing.members.push(member);
        if (item.kind === "job") {
          existing.jobCount += placement.count;
        } else if (item.kind === "event") {
          existing.eventCount += 1;
        }
        continue;
      }
      groups.set(key, {
        key,
        geometry: placement.geometry,
        members: [member],
        jobCount: item.kind === "job" ? placement.count : 0,
        eventCount: item.kind === "event" ? 1 : 0,
      });
    }
  }

  return [...groups.values()];
}

function markerInitials(item: PublicMapFieldItem): string {
  const name = item.kind === "job" ? item.title : item.organization;
  return (
    name
      .replace(/^Hosted by\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toLocaleUpperCase() ?? "")
      .join("") || "•"
  );
}

function randomMemberId(group: MapAreaGroup): string | null {
  if (!group.members.length) {
    return null;
  }
  const random = new Uint32Array(1);
  window.crypto.getRandomValues(random);
  return (
    group.members[(random[0] ?? 0) % group.members.length]?.item.id ?? null
  );
}

function updateAreaMarkerContent(
  element: HTMLButtonElement,
  group: MapAreaGroup,
  groupIndex: number,
): void {
  const identities = document.createElement("span");
  const copy = document.createElement("span");
  const primary = document.createElement("strong");
  const secondary = document.createElement("small");
  const jobOrganizations = group.members.filter(
    ({ item }) => item.kind === "job",
  ).length;
  const summary = [
    group.jobCount
      ? `${group.jobCount.toLocaleString("en-US")} ${group.jobCount === 1 ? "job" : "jobs"}`
      : null,
    group.eventCount
      ? `${group.eventCount.toLocaleString("en-US")} ${group.eventCount === 1 ? "event" : "events"}`
      : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" · ");
  const identitySummary = [
    jobOrganizations
      ? `${jobOrganizations.toLocaleString("en-US")} ${jobOrganizations === 1 ? "organization" : "organizations"}`
      : null,
    group.eventCount
      ? `${group.eventCount.toLocaleString("en-US")} event series`
      : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join(" · ");
  const visualMembers = [...group.members]
    .sort(
      (left, right) =>
        Number(Boolean(right.item.markerImage)) -
          Number(Boolean(left.item.markerImage)) ||
        left.item.title.localeCompare(right.item.title),
    )
    .slice(0, 3);

  element.dataset["large"] = String(group.members.length > 8);
  element.style.setProperty("--area-index", String(Math.min(groupIndex, 6)));
  element.setAttribute(
    "aria-label",
    `${group.geometry.label}: ${summary}. ${identitySummary}. Approximate area.`,
  );
  identities.className = styles["areaIdentities"] ?? "";
  identities.setAttribute("aria-hidden", "true");
  for (const { item } of visualMembers) {
    const identity = document.createElement("span");
    if (item.markerImage) {
      const image = document.createElement("img");
      image.src = item.markerImage.src;
      image.alt = "";
      image.decoding = "async";
      identity.append(image);
    } else {
      identity.textContent = markerInitials(item);
    }
    identities.append(identity);
  }
  copy.className = styles["areaCopy"] ?? "";
  primary.textContent = summary;
  secondary.textContent = identitySummary || group.geometry.label;
  copy.append(primary, secondary);
  element.replaceChildren(identities, copy);
}

export function PublicMapCanvas({
  items,
  temporalFocus,
  selectedId,
  hoveredId,
  onSelect,
  onOpenDetails,
  onClearSelection,
  onHover,
  onReady,
  onUnavailable,
  onViewportChange,
}: {
  items: readonly PublicMapFieldItem[];
  temporalFocus: PublicMapTemporalFocus | null;
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onOpenDetails: () => void;
  onClearSelection: () => void;
  onHover: (id: string | null) => void;
  onReady: () => void;
  onUnavailable: () => void;
  onViewportChange: (bounds: PublicMapBounds) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const selectedPopupRef = useRef<maplibregl.Popup | null>(null);
  const selectedPlacementRef = useRef<{
    itemId: string;
    geometry: PublicMapGeometry;
  } | null>(null);
  const logoMarkersRef = useRef(
    new Map<
      string,
      {
        marker: maplibregl.Marker;
        element: HTMLButtonElement;
        coordinates: readonly [number, number];
        persistent: boolean;
      }
    >(),
  );
  const logoMarkerElementsRef = useRef(new Map<string, HTMLButtonElement>());
  const areaMarkersRef = useRef(
    new Map<
      string,
      {
        marker: maplibregl.Marker;
        element: HTMLButtonElement;
        coordinates: readonly [number, number];
      }
    >(),
  );
  const areaMarkerElementsRef = useRef(new Map<string, HTMLButtonElement>());
  const [styleReady, setStyleReady] = useState(false);
  const itemsRef = useRef(items);
  const selectedIdRef = useRef(selectedId);
  const selectRef = useRef(onSelect);
  const openDetailsRef = useRef(onOpenDetails);
  const clearSelectionRef = useRef(onClearSelection);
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
  const areaGroups = useMemo(() => buildMapAreaGroups(items), [items]);
  const areaGroupsByKeyRef = useRef(new Map<string, MapAreaGroup>());
  const dataRef = useRef(featureCollections);
  const selectedItem = items.find((item) => item.id === selectedId);
  const selectedGeometry =
    selectedPlacementRef.current?.itemId === selectedId
      ? selectedPlacementRef.current.geometry
      : itemGeometries(selectedItem)[0];
  const selectedFocusKey =
    selectedItem && selectedGeometry
      ? `${selectedItem.id}|${mapGeometryLocationKey(selectedGeometry)}`
      : null;
  const selectedPopupKey =
    selectedItem && selectedFocusKey
      ? [
          selectedFocusKey,
          selectedItem.kind,
          selectedItem.title,
          selectedItem.organization,
          selectedItem.markerImage?.src ?? "",
          selectedGeometry?.label ?? "",
          selectedItem.recordCount,
        ].join("|")
      : null;

  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    openDetailsRef.current = onOpenDetails;
  }, [onOpenDetails]);

  useEffect(() => {
    clearSelectionRef.current = onClearSelection;
  }, [onClearSelection]);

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
    const desiredKeys = new Set<string>();
    for (const feature of [
      ...logoFeatureCollections.opportunities.features,
      ...logoFeatureCollections.anchors.features,
    ]) {
      const locationKey = [
        feature.properties.precision,
        feature.geometry.coordinates[0].toFixed(5),
        feature.geometry.coordinates[1].toFixed(5),
        feature.properties.precision === "area"
          ? feature.properties.locationLabel
          : "",
      ].join(":");
      const markerKey = `${feature.properties.id}:${locationKey}`;
      desiredKeys.add(markerKey);
      const imageSource = sourceByImageId.get(feature.properties.markerImage);
      const current = logoMarkersRef.current.get(markerKey);
      if (current) {
        current.coordinates = feature.geometry.coordinates;
        current.persistent = feature.properties.kind === "venue";
        current.marker.setLngLat([...feature.geometry.coordinates] as [
          number,
          number,
        ]);
        continue;
      }
      const element = document.createElement("button");
      const artwork = document.createElement("span");
      const signal = document.createElement("span");
      const timeLabel = document.createElement("span");
      element.type = "button";
      element.className = styles["logoMarker"] ?? "";
      element.dataset["mapItemId"] = feature.properties.id;
      element.dataset["locationKey"] = locationKey;
      element.dataset["kind"] = feature.properties.kind;
      element.dataset["precision"] = feature.properties.precision;
      element.dataset["selected"] =
        feature.properties.id === selectedIdRef.current ? "true" : "false";
      element.dataset["hovered"] = "false";
      if (element.dataset["selected"] === "true") {
        element.setAttribute("aria-current", "true");
      }
      element.style.setProperty(
        "--marker-index",
        String(Math.min(logoMarkersRef.current.size, 6)),
      );
      const markerLabel = `${feature.properties.title} on map`;
      element.dataset["defaultLabel"] = markerLabel;
      element.setAttribute("aria-label", markerLabel);
      artwork.className = styles["markerArtwork"] ?? "";
      signal.className = styles["markerSignal"] ?? "";
      timeLabel.className = styles["markerTimeLabel"] ?? "";
      timeLabel.hidden = true;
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
      element.append(artwork, signal, timeLabel);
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
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        const item = itemsRef.current.find(
          (candidate) => candidate.id === feature.properties.id,
        );
        const geometry = itemGeometries(item).find(
          (candidate) =>
            candidate.coordinates[0] === feature.geometry.coordinates[0] &&
            candidate.coordinates[1] === feature.geometry.coordinates[1],
        );
        if (geometry) {
          selectedPlacementRef.current = {
            itemId: feature.properties.id,
            geometry,
          };
        }
        selectRef.current(feature.properties.id);
      });
      element.addEventListener("mouseenter", () =>
        hoverRef.current(feature.properties.id),
      );
      element.addEventListener("mouseleave", () => hoverRef.current(null));
      element.addEventListener("focus", () =>
        hoverRef.current(feature.properties.id),
      );
      element.addEventListener("blur", () => hoverRef.current(null));
      const marker = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([...feature.geometry.coordinates] as [number, number])
        .addTo(map);
      logoMarkersRef.current.set(markerKey, {
        marker,
        element,
        coordinates: feature.geometry.coordinates,
        persistent: feature.properties.kind === "venue",
      });
      logoMarkerElementsRef.current.set(markerKey, element);
    }

    for (const [key, entry] of logoMarkersRef.current) {
      if (!desiredKeys.has(key)) {
        entry.marker.remove();
        logoMarkersRef.current.delete(key);
        logoMarkerElementsRef.current.delete(key);
      }
    }
  }, [items, logoFeatureCollections, styleReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) {
      return;
    }
    const syncVisibility = () => {
      const showOpportunities = map.getZoom() > 10;
      for (const entry of logoMarkersRef.current.values()) {
        entry.element.hidden = !entry.persistent && !showOpportunities;
        keepMarkerInsideMapFrame(map, entry.element, entry.coordinates);
      }
    };
    syncVisibility();
    map.on("zoom", syncVisibility);
    map.on("moveend", syncVisibility);
    map.on("resize", syncVisibility);
    return () => {
      map.off("zoom", syncVisibility);
      map.off("moveend", syncVisibility);
      map.off("resize", syncVisibility);
    };
  }, [logoFeatureCollections, styleReady]);

  useEffect(() => {
    for (const element of logoMarkerElementsRef.current.values()) {
      const active = element.dataset["mapItemId"] === temporalFocus?.id;
      const timeLabel = element.querySelector<HTMLElement>(
        `.${styles["markerTimeLabel"] ?? ""}`,
      );
      if (!active || !temporalFocus) {
        delete element.dataset["temporalState"];
        element.style.removeProperty("--temporal-progress");
        element.setAttribute(
          "aria-label",
          element.dataset["defaultLabel"] ?? "Map result",
        );
        if (timeLabel) {
          timeLabel.hidden = true;
          timeLabel.textContent = "";
        }
        continue;
      }
      element.dataset["temporalState"] = temporalFocus.state;
      element.style.setProperty(
        "--temporal-progress",
        `${Math.round(temporalFocus.progress * 360)}deg`,
      );
      element.setAttribute(
        "aria-label",
        `${element.dataset["defaultLabel"] ?? "Map result"}. ${temporalFocus.label}`,
      );
      if (timeLabel) {
        timeLabel.hidden = false;
        timeLabel.textContent = temporalFocus.label;
      }
    }
  }, [temporalFocus]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) {
      return;
    }

    areaGroupsByKeyRef.current = new Map(
      areaGroups.map((group) => [group.key, group]),
    );
    const desiredKeys = new Set(areaGroups.map((group) => group.key));

    for (const [groupIndex, group] of areaGroups.entries()) {
      const current = areaMarkersRef.current.get(group.key);
      if (current) {
        current.coordinates = group.geometry.coordinates;
        current.marker.setLngLat({
          lng: group.geometry.coordinates[0],
          lat: group.geometry.coordinates[1],
        });
        updateAreaMarkerContent(current.element, group, groupIndex);
        continue;
      }
      const element = document.createElement("button");
      element.type = "button";
      element.className = styles["areaMarker"] ?? "";
      element.dataset["areaKey"] = group.key;
      element.dataset["selected"] = "false";
      element.dataset["hovered"] = "false";
      updateAreaMarkerContent(element, group, groupIndex);
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        const currentGroup = areaGroupsByKeyRef.current.get(group.key);
        const id = currentGroup ? randomMemberId(currentGroup) : null;
        if (id) {
          selectedPlacementRef.current = {
            itemId: id,
            geometry: currentGroup?.geometry ?? group.geometry,
          };
          selectRef.current(id);
        }
      });
      element.addEventListener("mouseenter", () => {
        const id =
          areaGroupsByKeyRef.current.get(group.key)?.members[0]?.item.id ??
          null;
        hoverRef.current(id);
      });
      element.addEventListener("mouseleave", () => hoverRef.current(null));
      element.addEventListener("focus", () => {
        const id =
          areaGroupsByKeyRef.current.get(group.key)?.members[0]?.item.id ??
          null;
        hoverRef.current(id);
      });
      element.addEventListener("blur", () => hoverRef.current(null));

      const [longitude, latitude] = group.geometry.coordinates;
      const marker = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat({ lng: longitude, lat: latitude })
        .addTo(map);
      areaMarkersRef.current.set(group.key, {
        marker,
        element,
        coordinates: group.geometry.coordinates,
      });
      areaMarkerElementsRef.current.set(group.key, element);
    }

    for (const [key, entry] of areaMarkersRef.current) {
      if (!desiredKeys.has(key)) {
        entry.marker.remove();
        areaMarkersRef.current.delete(key);
        areaMarkerElementsRef.current.delete(key);
      }
    }

    const syncZoomTreatment = () => {
      const close = map.getZoom() >= 13.6;
      for (const entry of areaMarkersRef.current.values()) {
        entry.element.dataset["close"] = String(close);
        keepMarkerInsideMapFrame(map, entry.element, entry.coordinates);
      }
    };
    syncZoomTreatment();
    map.on("zoom", syncZoomTreatment);
    map.on("moveend", syncZoomTreatment);
    map.on("resize", syncZoomTreatment);

    return () => {
      map.off("zoom", syncZoomTreatment);
      map.off("moveend", syncZoomTreatment);
      map.off("resize", syncZoomTreatment);
    };
  }, [areaGroups, styleReady]);

  useEffect(
    () => () => {
      for (const entry of logoMarkersRef.current.values()) {
        entry.marker.remove();
      }
      logoMarkersRef.current.clear();
      logoMarkerElementsRef.current.clear();
      for (const entry of areaMarkersRef.current.values()) {
        entry.marker.remove();
      }
      areaMarkersRef.current.clear();
      areaMarkerElementsRef.current.clear();
    },
    [],
  );

  useEffect(() => {
    const itemsById = new Map(items.map((item) => [item.id, item]));
    const selectedLocations = new Set(
      itemGeometries(itemsById.get(selectedId ?? "")).map(
        mapGeometryLocationKey,
      ),
    );
    const hoveredLocations = new Set(
      itemGeometries(itemsById.get(hoveredId ?? "")).map(
        mapGeometryLocationKey,
      ),
    );
    for (const element of logoMarkerElementsRef.current.values()) {
      const itemId = element.dataset["mapItemId"];
      const location = element.dataset["locationKey"];
      const selected =
        itemId === selectedId ||
        (location !== undefined && selectedLocations.has(location));
      element.dataset["selected"] = String(selected);
      if (selected) {
        element.setAttribute("aria-current", "true");
      } else {
        element.removeAttribute("aria-current");
      }
      element.dataset["hovered"] = String(
        itemId === hoveredId ||
          (location !== undefined && hoveredLocations.has(location)),
      );
    }
    for (const [key, element] of areaMarkerElementsRef.current) {
      const group = areaGroups.find((candidate) => candidate.key === key);
      const selected =
        group?.members.some(({ item }) => item.id === selectedId) ?? false;
      element.dataset["selected"] = String(selected);
      if (selected) {
        element.setAttribute("aria-current", "true");
      } else {
        element.removeAttribute("aria-current");
      }
      element.dataset["hovered"] = String(
        group?.members.some(({ item }) => item.id === hoveredId) ?? false,
      );
    }
  }, [areaGroups, hoveredId, items, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (selectedPlacementRef.current?.itemId !== selectedIdRef.current) {
      selectedPlacementRef.current = null;
    }
    const selected = itemsRef.current.find(
      (item) => item.id === selectedIdRef.current,
    );
    const geometry =
      selectedPlacementRef.current?.geometry ?? itemGeometries(selected)[0];
    if (!map || !selected || !geometry || !map.isStyleLoaded()) {
      return;
    }
    focusMapItem(map, geometry);
  }, [selectedFocusKey]);

  useEffect(() => {
    const map = mapRef.current;
    selectedPopupRef.current?.remove();
    selectedPopupRef.current = null;
    const selected = itemsRef.current.find(
      (item) => item.id === selectedIdRef.current,
    );
    const geometry =
      selectedPlacementRef.current?.geometry ?? itemGeometries(selected)[0];
    if (!map || !selected || !geometry || !selectedPopupKey) {
      return;
    }
    selectedPopupRef.current = createSelectionPopup(
      map,
      selected,
      geometry,
      () => openDetailsRef.current(),
      () => clearSelectionRef.current(),
    );
    return () => {
      selectedPopupRef.current?.remove();
      selectedPopupRef.current = null;
    };
  }, [selectedPopupKey]);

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
    // The discovery list can change width without a window resize.
    const resizeObserver = !globalThis.ResizeObserver
      ? null
      : new ResizeObserver(() => map.resize());
    resizeObserver?.observe(containerRef.current);
    let ready = false;
    let unavailableReported = false;
    const reportUnavailable = () => {
      if (ready || unavailableReported) {
        return;
      }
      unavailableReported = true;
      onUnavailable();
    };
    const readinessTimeout = window.setTimeout(
      reportUnavailable,
      MAP_READY_TIMEOUT_MS,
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
          const initialGeometry = itemGeometries(initiallySelected)[0];
          if (initialGeometry) {
            focusMapItem(map, initialGeometry);
            selectedPopupRef.current = createSelectionPopup(
              map,
              initiallySelected,
              initialGeometry,
              () => openDetailsRef.current(),
              () => clearSelectionRef.current(),
            );
          }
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
        ready = true;
        window.clearTimeout(readinessTimeout);
        onReady();
        publishViewport();
      }
    });
    map.on("error", (event) => {
      if (!map.isStyleLoaded() && event.error) {
        reportUnavailable();
      }
    });

    return () => {
      window.clearTimeout(readinessTimeout);
      selectedPopupRef.current?.remove();
      selectedPopupRef.current = null;
      map.off("moveend", publishViewport);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [onReady, onUnavailable]);

  return <div ref={containerRef} style={{ height: "100%", width: "100%" }} />;
}
