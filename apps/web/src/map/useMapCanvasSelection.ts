"use client";

import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useCallback, useEffect, useRef, type RefObject } from "react";

import type { PublicMapFieldItem, PublicMapGeometry } from "./types";

export function itemGeometries(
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

function focusMapItem(
  map: MapLibreMap,
  geometry: PublicMapGeometry,
  occludedLeft: number,
): void {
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
      ? { top: 48, right: 24, bottom: 96, left: 24 + occludedLeft }
      : { top: 72, right: 48, bottom: 72, left: 48 + occludedLeft },
  });
}

function createSelectionPopup(
  map: MapLibreMap,
  item: PublicMapFieldItem,
  geometry: PublicMapGeometry,
  onOpenDetails: () => void,
  onClearSelection: () => void,
): maplibregl.Popup {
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

/** Own the selected card and focus the camera only when selection changes. */
export function useMapCanvasSelection({
  mapRef,
  items,
  itemsRef,
  selectedId,
  detailsOpen,
  styleReady,
  occludedLeftRef,
  onOpenDetails,
  onClearSelection,
}: {
  mapRef: RefObject<MapLibreMap | null>;
  items: readonly PublicMapFieldItem[];
  itemsRef: RefObject<readonly PublicMapFieldItem[]>;
  selectedId: string | null;
  detailsOpen: boolean;
  styleReady: boolean;
  occludedLeftRef: RefObject<number>;
  onOpenDetails: () => void;
  onClearSelection: () => void;
}) {
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const selected = items.find((item) => item.id === selectedId);
  const onOpenDetailsRef = useRef(onOpenDetails);
  const onClearSelectionRef = useRef(onClearSelection);
  useEffect(() => {
    onOpenDetailsRef.current = onOpenDetails;
    onClearSelectionRef.current = onClearSelection;
  }, [onClearSelection, onOpenDetails]);
  const placementRef = useRef<{
    itemId: string;
    geometry: PublicMapGeometry;
  } | null>(null);
  const clearPopup = useCallback(() => {
    popupRef.current?.remove();
    popupRef.current = null;
  }, []);

  useEffect(() => {
    if (placementRef.current?.itemId !== selectedId) {
      placementRef.current = null;
    }
    const selected = itemsRef.current.find((item) => item.id === selectedId);
    const geometry =
      placementRef.current?.geometry ?? itemGeometries(selected)[0];
    if (mapRef.current && styleReady && geometry) {
      focusMapItem(mapRef.current, geometry, occludedLeftRef.current);
    }
  }, [itemsRef, mapRef, occludedLeftRef, selectedId, styleReady]);

  useEffect(() => {
    const geometry =
      placementRef.current?.itemId === selectedId
        ? placementRef.current.geometry
        : itemGeometries(selected)[0];
    clearPopup();
    if (
      !mapRef.current ||
      !styleReady ||
      detailsOpen ||
      !selected ||
      !geometry
    ) {
      return;
    }
    popupRef.current = createSelectionPopup(
      mapRef.current,
      selected,
      geometry,
      () => onOpenDetailsRef.current(),
      () => onClearSelectionRef.current(),
    );
    return clearPopup;
  }, [clearPopup, detailsOpen, mapRef, selected, selectedId, styleReady]);

  return { placementRef, clearPopup };
}
