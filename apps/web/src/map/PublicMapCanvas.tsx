"use client";

import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";

import { mapGeometryLocationKey } from "./geometryValues";
import { itemGeometries } from "./geometryValues";
import {
  buildPublicMapFeatureCollections,
  publicMapMarkerImageId,
} from "./mapGeometry";
import {
  buildMapAreaGroups,
  createMarkerImage,
  keepMarkersInsideMapFrame,
  randomMemberId,
  updateAreaMarkerContent,
  type MapAreaGroup,
} from "./mapMarkers";
import {
  addBuffaloGeography,
  addMapDataLayers,
  ANCHORS_SOURCE,
  AREAS_SOURCE,
  OPPORTUNITIES_SOURCE,
  tuneBasemap,
} from "./mapPaint";
import styles from "./PublicMapCanvas.module.css";
import { useMapCanvasSelection } from "./useMapCanvasSelection";

import type {
  PublicMapBounds,
  PublicMapFieldItem,
  PublicMapTemporalFocus,
} from "@/search/types";

import "maplibre-gl/dist/maplibre-gl.css";

maplibregl.setWorkerUrl("/vendor/maplibre/maplibre-gl-worker.mjs");

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const MAP_READY_TIMEOUT_MS = 10_000;
const BUFFALO_CAMERA = {
  center: [-78.8736, 42.9145] as [number, number],
  zoom: 12.45,
  pitch: 42,
  bearing: -12,
};

/** A first-party event drawn as a landmark until it ends. */
export interface PublicMapFeaturedMarker {
  readonly id: string;
  /** "TUE 13 OCT" */
  readonly date: string;
  readonly label: string;
}

export function PublicMapCanvas({
  items,
  temporalFocus,
  featured = null,
  selectedId,
  detailsOpen,
  hoveredId,
  onSelect,
  onOpenDetails,
  onClearSelection,
  onHover,
  onReady,
  onUnavailable,
  onViewportChange,
  occludedLeft,
}: {
  items: readonly PublicMapFieldItem[];
  temporalFocus: PublicMapTemporalFocus | null;
  featured?: PublicMapFeaturedMarker | null;
  selectedId: string | null;
  detailsOpen: boolean;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onOpenDetails: () => void;
  onClearSelection: () => void;
  onHover: (id: string | null) => void;
  onReady: () => void;
  onUnavailable: () => void;
  onViewportChange: (bounds: PublicMapBounds) => void;
  /** Width of the panel floating over the map's left edge, in pixels. */
  occludedLeft: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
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
  const featuredIdRef = useRef(featured?.id ?? null);
  featuredIdRef.current = featured?.id ?? null;
  const selectedIdRef = useRef(selectedId);
  const occludedLeftRef = useRef(occludedLeft);
  const { placementRef: selectedPlacementRef, clearPopup } =
    useMapCanvasSelection({
      mapRef,
      items,
      itemsRef,
      selectedId,
      detailsOpen,
      styleReady,
      occludedLeftRef,
      onOpenDetails,
      onClearSelection,
    });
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
  const areaGroups = useMemo(() => buildMapAreaGroups(items), [items]);
  const areaGroupsByKeyRef = useRef(new Map<string, MapAreaGroup>());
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

  // The camera centers on what stays visible beside a floating panel.
  useEffect(() => {
    occludedLeftRef.current = occludedLeft;
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const padding = map.getPadding();
    if (padding.left === occludedLeft) {
      return;
    }
    if (!styleReady) {
      map.setPadding({ ...padding, left: occludedLeft });
      return;
    }
    map.easeTo({
      padding: { ...padding, left: occludedLeft },
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 300,
    });
  }, [occludedLeft, styleReady]);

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
        current.persistent =
          feature.properties.kind === "venue" ||
          feature.properties.id === featuredIdRef.current;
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
        artwork.append(createMarkerImage(imageSource));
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
        persistent:
          feature.properties.kind === "venue" ||
          feature.properties.id === featuredIdRef.current,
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
  }, [items, logoFeatureCollections, selectedPlacementRef, styleReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) {
      return;
    }
    const syncVisibility = () => {
      const showOpportunities = map.getZoom() > 10;
      for (const entry of logoMarkersRef.current.values()) {
        entry.element.hidden = !entry.persistent && !showOpportunities;
      }
      keepMarkersInsideMapFrame(map, logoMarkersRef.current.values());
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
    const labelClass = styles["featuredLabel"] ?? "";
    for (const entry of logoMarkersRef.current.values()) {
      const { element } = entry;
      const isFeatured =
        featured !== null && element.dataset["mapItemId"] === featured.id;
      element.querySelector(`.${labelClass}`)?.remove();
      // The countdown effect reads defaultLabel, so the landmark's name lives there.
      const baseLabel =
        element.dataset["baseLabel"] ??
        element.dataset["defaultLabel"] ??
        "Map result";
      element.dataset["baseLabel"] = baseLabel;
      if (!isFeatured) {
        delete element.dataset["featured"];
        element.dataset["defaultLabel"] = baseLabel;
        continue;
      }
      entry.persistent = true;
      element.dataset["featured"] = "true";
      element.dataset["defaultLabel"] =
        `${baseLabel}. ${featured.label}, ${featured.date}`;
      element.setAttribute("aria-label", element.dataset["defaultLabel"]);
      const label = document.createElement("span");
      const date = document.createElement("strong");
      const caption = document.createElement("span");
      label.className = labelClass;
      label.setAttribute("aria-hidden", "true");
      date.textContent = featured.date;
      caption.textContent = featured.label;
      label.append(date, caption);
      element.append(label);
    }
  }, [featured, logoFeatureCollections, styleReady]);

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
      }
      keepMarkersInsideMapFrame(map, areaMarkersRef.current.values());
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
  }, [areaGroups, selectedPlacementRef, styleReady]);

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
    const groupsByKey = new Map(areaGroups.map((group) => [group.key, group]));
    for (const [key, element] of areaMarkerElementsRef.current) {
      const group = groupsByKey.get(key);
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
    if (!containerRef.current || mapRef.current) {
      return;
    }
    const container = containerRef.current;
    const capabilityProbe = document.createElement("canvas");
    const probeContext = capabilityProbe.getContext("webgl2");
    if (!probeContext) {
      onUnavailable();
      return;
    }
    probeContext.getExtension?.("WEBGL_lose_context")?.loseContext();
    let map: MapLibreMap;
    try {
      const isNarrow = window.matchMedia("(max-width: 1023px)").matches;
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
    map.setPadding({
      top: 0,
      right: 0,
      bottom: 0,
      left: occludedLeftRef.current,
    });
    // The discovery list can change width without a window resize.
    const resizeObserver = !globalThis.ResizeObserver
      ? null
      : new ResizeObserver(() => map.resize());
    resizeObserver?.observe(containerRef.current);
    let ready = false;
    let unavailableReported = false;
    const reportUnavailable = () => {
      if (unavailableReported) {
        return;
      }
      unavailableReported = true;
      onUnavailable();
    };
    const readinessTimeout = window.setTimeout(() => {
      if (!ready) {
        reportUnavailable();
      }
    }, MAP_READY_TIMEOUT_MS);
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      reportUnavailable();
    };
    container.addEventListener("webglcontextlost", handleContextLost, true);
    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 88, unit: "imperial" }),
      "bottom-left",
    );

    // Only moves a person makes re-rank the list. The initial camera settling
    // would otherwise reorder server-rendered results right after load.
    const publishViewport = (event: { originalEvent?: unknown }) => {
      if (!event.originalEvent) {
        return;
      }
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
        addMapDataLayers(map);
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
          void source
            .getClusterExpansionZoom(clusterId)
            .then((zoom) => {
              map.easeTo({
                center: event.lngLat,
                zoom,
                duration: window.matchMedia("(prefers-reduced-motion: reduce)")
                  .matches
                  ? 0
                  : 420,
              });
            })
            .catch(() => {
              // The cluster can disappear while GeoJSON is being replaced.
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
        if (
          !initiallySelected &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          map.easeTo({
            center: BUFFALO_CAMERA.center,
            zoom: window.matchMedia("(max-width: 1023px)").matches
              ? 12.05
              : BUFFALO_CAMERA.zoom,
            pitch: window.matchMedia("(max-width: 1023px)").matches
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
      }
    });
    map.on("error", (event) => {
      if (event.error && !ready && !map.isStyleLoaded()) {
        reportUnavailable();
      }
    });

    return () => {
      window.clearTimeout(readinessTimeout);
      clearPopup();
      container.removeEventListener(
        "webglcontextlost",
        handleContextLost,
        true,
      );
      map.off("moveend", publishViewport);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [clearPopup, onReady, onUnavailable]);

  return <div ref={containerRef} style={{ height: "100%", width: "100%" }} />;
}
