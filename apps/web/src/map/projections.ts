import {
  validateQueryProjection,
  type QueryProjection,
} from "@buffalo/projection-contracts";

import type {
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapLayer,
} from "./types";

function fieldItemLayers(item: PublicMapFieldItem): readonly PublicMapLayer[] {
  if (item.layers) {
    return item.layers;
  }
  return item.kind === "job"
    ? ["job"]
    : item.kind === "event"
      ? ["event"]
      : ["place"];
}

export interface PublicMapFieldData {
  readonly asOf: string;
  readonly counts: {
    readonly jobs: number;
    readonly events: number;
    readonly places: number;
  };
  readonly items: readonly PublicMapFieldItem[];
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
  return [...new Set(searchTerms(text))].join(" ");
}

function searchTerms(value: string): string[] {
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
  if (item.layers) {
    projected.layers = item.layers;
  }
  if (item.eventTiming) {
    projected.eventTiming = item.eventTiming;
  }
  if (item.space) {
    projected.space = item.space;
  }
  if (item.mapPlacements) {
    projected.mapPlacements = item.mapPlacements;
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
    if (!fieldItemLayers(item).some((layer) => layers.has(layer))) {
      return [];
    }
    return query.length === 0 ||
      query.every((term) => item.searchText.includes(term))
      ? [projectFieldItemForLayers(item, layers)]
      : [];
  });
}

export function isPublicMapObjectInspectorProjection(
  value: Parameters<typeof validateQueryProjection>[0],
): value is PublicMapObjectInspectorProjection {
  if (
    validateQueryProjection(value).length > 0 ||
    !value ||
    typeof value !== "object"
  ) {
    return false;
  }
  const projection = value as Record<string, unknown>;
  if (projection["kind"] !== "object-inspector") {
    return false;
  }
  const data = projection["data"];
  if (!data || typeof data !== "object") {
    return false;
  }
  const item = (data as Record<string, unknown>)["item"];
  return (
    Boolean(item) &&
    typeof item === "object" &&
    typeof (item as Record<string, unknown>)["id"] === "string" &&
    typeof (item as Record<string, unknown>)["title"] === "string"
  );
}
