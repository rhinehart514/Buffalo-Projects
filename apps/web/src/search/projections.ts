import type {
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapLayer,
} from "./types";
import { publicMapItemLayers } from "./view";

import type { BuffaloNowProjectionData } from "@/queries/buffaloNow";
import { type QueryProjection } from "@/queries/projection";

export interface PublicMapFieldData {
  readonly asOf: string;
  readonly counts: {
    readonly jobs: number;
    readonly events: number;
    readonly places: number;
  };
  readonly items: readonly PublicMapFieldItem[];
  readonly jobsEvidence: BuffaloNowProjectionData["jobsEvidence"];
}

export type PublicMapFieldProjection = QueryProjection<
  "buffalo-field",
  PublicMapFieldData
>;

export interface PublicMapObjectInspectorData {
  readonly item: PublicMapItem;
}

export type PublicMapObjectInspectorProjection = QueryProjection<
  "object-inspector",
  PublicMapObjectInspectorData
>;

type MutablePublicMapFieldItem = {
  -readonly [Key in keyof PublicMapFieldItem]: PublicMapFieldItem[Key];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function fieldSearchText(item: PublicMapItem): string {
  const text = [
    item.title,
    item.organization,
    item.summary,
    item.locationLabel,
    item.sourceName,
    ...item.facts,
    ...(item.openings?.flatMap((opening) => [
      opening.title,
      opening.locationLabel,
      opening.compensation ?? "",
    ]) ?? []),
  ].join(" ");
  const shown = new Set(
    shownTerms(item, item.kind === "event" ? item.facts[0] : null),
  );
  return [...new Set(searchTerms(text))]
    .filter((term) => !shown.has(term))
    .join(" ");
}

/** The words a row already carries in its own fields. */
function shownTerms(
  item: Pick<PublicMapItem, "title" | "organization" | "locationLabel">,
  eventDateLabel?: string | null,
): string[] {
  return searchTerms(
    [
      item.title,
      item.organization,
      item.locationLabel,
      eventDateLabel ?? "",
    ].join(" "),
  );
}

export function searchTerms(value: string): string[] {
  return value
    .normalize("NFKD")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function projectPublicMapFieldItem(
  item: PublicMapItem,
): PublicMapFieldItem {
  const projected: MutablePublicMapFieldItem = {
    id: item.id,
    kind: item.kind,
    title: item.title,
    organization: item.organization,
    locationLabel: item.locationLabel,
    markerImage: item.markerImage ?? null,
    date: item.date,
    eventDateLabel: item.kind === "event" ? (item.facts[0] ?? null) : null,
    geometry: item.geometry,
    recordCount: item.openings?.length ?? 1,
    searchText: fieldSearchText(item),
  };
  if (item.objectType) {
    projected.objectType = item.objectType;
  }
  if (item.organizationPath) {
    projected.organizationPath = item.organizationPath;
  }
  const detailPath = item.organizationPath ?? item.detailPath;
  if (detailPath) {
    projected.detailPath = detailPath;
  }
  if (item.layers) {
    projected.layers = item.layers;
  }
  if (item.eventTiming) {
    projected.eventTiming = item.eventTiming;
  }
  if (item.builderFit !== undefined) {
    projected.builderFit = item.builderFit;
  }
  if (item.mapPlacements) {
    projected.mapPlacements = item.mapPlacements;
  }
  const fits = (item.openings ?? []).flatMap((opening) =>
    opening.builderFit === null ? [] : [opening.builderFit],
  );
  if (fits.length > 0) {
    projected.builderFit = Math.max(...fits);
  }
  return projected;
}

function projectFieldItemForLayers(
  item: PublicMapFieldItem,
  layers: ReadonlySet<PublicMapLayer>,
): PublicMapFieldItem {
  if (item.kind !== "job" || layers.has("job") || !layers.has("place")) {
    return item;
  }
  const placePlacements = item.mapPlacements?.filter(
    (placement) => placement.geometry.precision === "address",
  );
  if (!placePlacements?.length) {
    return item;
  }
  return {
    ...item,
    geometry:
      placePlacements.length === 1 ? placePlacements[0]!.geometry : null,
    mapPlacements: placePlacements,
  };
}

export function filterPublicMapFieldItems(
  items: readonly PublicMapFieldItem[],
  view: Pick<
    { query: string; layers: readonly PublicMapLayer[] },
    "query" | "layers"
  >,
): PublicMapFieldItem[] {
  const layers = new Set(view.layers);
  const query = searchTerms(view.query);
  return items.flatMap((item) => {
    if (!publicMapItemLayers(item).some((layer) => layers.has(layer))) {
      return [];
    }
    if (query.length > 0) {
      const text = `${item.searchText} ${shownTerms(item, item.eventDateLabel).join(" ")}`;
      if (!query.every((term) => text.includes(term))) {
        return [];
      }
    }
    return [projectFieldItemForLayers(item, layers)];
  });
}

/**
 * An answered search matches some of an employer's openings, not all of them.
 * Narrow the marker to the matches so the map counts what the list counts.
 * A marker split across places cannot say where each match is, so no place
 * claims more than the matches.
 */
export function narrowFieldItemToOpenings(
  item: PublicMapFieldItem,
  matchingOpenings: number,
): PublicMapFieldItem {
  if (
    item.kind !== "job" ||
    matchingOpenings < 1 ||
    matchingOpenings >= item.recordCount
  ) {
    return item;
  }
  const narrowed: PublicMapFieldItem = {
    ...item,
    recordCount: matchingOpenings,
  };
  const placements = item.mapPlacements;
  if (!placements) {
    return narrowed;
  }
  return {
    ...narrowed,
    mapPlacements: placements.map((placement) => ({
      ...placement,
      count: Math.min(placement.count, matchingOpenings),
    })),
  };
}

export function isPublicMapObjectInspectorProjection(
  value: unknown,
): value is PublicMapObjectInspectorProjection {
  if (!isRecord(value) || value["kind"] !== "object-inspector") {
    return false;
  }
  const data = value["data"];
  if (!isRecord(data)) {
    return false;
  }
  const item = data["item"];
  return (
    isRecord(item) &&
    typeof item["id"] === "string" &&
    typeof item["title"] === "string"
  );
}
