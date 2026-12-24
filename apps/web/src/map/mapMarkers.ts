import type { Map as MapLibreMap } from "maplibre-gl";
import { getImageProps } from "next/image";

import { mapGeometryLocationKey, markerInitials } from "./geometryValues";
import styles from "./PublicMapCanvas.module.css";

import type { PublicMapFieldItem, PublicMapGeometry } from "@/search/types";

/**
 * Creates a map artwork image through the Next image optimizer. Markers are
 * DOM elements outside React, and event flyers are often hundreds of KB.
 */
export function createMarkerImage(src: string): HTMLImageElement {
  const { props } = getImageProps({ src, alt: "", width: 64, height: 64 });
  const image = document.createElement("img");
  image.src = props.src;
  if (props.srcSet) {
    image.srcset = props.srcSet;
  }
  image.alt = "";
  image.decoding = "async";
  return image;
}

/**
 * Hides markers whose box would cross the map frame. Every marker is measured
 * before any is written, so a zoom frame forces one layout instead of one per
 * marker.
 */
export function keepMarkersInsideMapFrame(
  map: MapLibreMap,
  entries: Iterable<{
    readonly element: HTMLButtonElement;
    readonly coordinates: readonly [number, number];
  }>,
): void {
  const container = map.getContainer();
  const width = container.clientWidth;
  const height = container.clientHeight;
  const edgeGap = 8;
  const measured = Array.from(entries, ({ element, coordinates }) => {
    const point = map.project([...coordinates] as [number, number]);
    const halfWidth = Math.max(element.offsetWidth / 2, 24);
    const halfHeight = Math.max(element.offsetHeight / 2, 24);
    const contained =
      point.x >= halfWidth + edgeGap &&
      point.x <= width - halfWidth - edgeGap &&
      point.y >= halfHeight + edgeGap &&
      point.y <= height - halfHeight - edgeGap;
    return { element, contained };
  });
  for (const { element, contained } of measured) {
    element.dataset["edgeHidden"] = String(!contained);
    element.tabIndex = contained ? 0 : -1;
  }
}

export interface MapAreaGroup {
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
export function buildMapAreaGroups(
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

export function randomMemberId(group: MapAreaGroup): string | null {
  if (!group.members.length) {
    return null;
  }
  const random = new Uint32Array(1);
  window.crypto.getRandomValues(random);
  return (
    group.members[(random[0] ?? 0) % group.members.length]?.item.id ?? null
  );
}

export function updateAreaMarkerContent(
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
      identity.append(createMarkerImage(item.markerImage.src));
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
