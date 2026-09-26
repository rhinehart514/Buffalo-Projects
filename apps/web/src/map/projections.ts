import {
  validateQueryProjection,
  type QueryProjection,
} from "@buffalo/projection-contracts";

import type {
  PublicMapFieldItem,
  PublicMapItem,
  PublicMapOpening,
  PublicMapLayer,
} from "./types";

import type { BuffaloNowProjectionData } from "@/queries/buffaloNow";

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
  readonly jobsEvidence?: BuffaloNowProjectionData["jobsEvidence"];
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
    ...(item.openings?.map(openingSearchText) ?? []),
  ].join(" ");
  return [...new Set(searchTerms(text))].join(" ");
}

function openingSearchText(opening: PublicMapOpening): string {
  return [
    opening.title,
    opening.locationLabel,
    opening.compensation ?? "",
  ].join(" ");
}

function identitySearchPhrases(
  item: Pick<PublicMapItem, "title" | "organization" | "locationLabel">,
): string[][] {
  return [item.title, item.locationLabel].map(searchTerms);
}

function roleSearchTerms(
  query: string,
  item: Pick<PublicMapItem, "title" | "organization" | "locationLabel">,
): string[] {
  const terms = searchTerms(query);
  const identityIndexes = new Set<number>();
  const employer = searchTerms(item.title);
  // An employer-name prefix is useful discovery; a later generic word such
  // as "software" in "Founders Software" must still match an actual role.
  let employerPrefixLength = 0;
  while (
    employerPrefixLength < Math.min(terms.length, employer.length) &&
    employer[employerPrefixLength]!.startsWith(terms[employerPrefixLength]!)
  ) {
    identityIndexes.add(employerPrefixLength);
    employerPrefixLength += 1;
  }
  for (const phrase of identitySearchPhrases(item)) {
    if (phrase.length === 0) {
      continue;
    }
    if (phrase.length === 1) {
      const identityTerm = phrase[0]!;
      terms.forEach((term, index) => {
        if (identityTerm.includes(term)) {
          identityIndexes.add(index);
        }
      });
      continue;
    }
    for (let start = 0; start <= terms.length - phrase.length; start += 1) {
      const matches = phrase.every((identityTerm, offset) =>
        identityTerm.includes(terms[start + offset]!),
      );
      if (matches) {
        phrase.forEach((_, offset) => identityIndexes.add(start + offset));
      }
    }
  }
  return terms.filter((_, index) => !identityIndexes.has(index));
}

function openingMatchesTerms(text: string, terms: readonly string[]): boolean {
  const openingTerms = searchTerms(text);
  return terms.every((term) =>
    openingTerms.some((openingTerm) => openingTerm.includes(term)),
  );
}

function matchingOpeningIndexes(
  item: PublicMapFieldItem,
  query: string,
): ReadonlySet<number> {
  const openings = item.openingSearch ?? [];
  const terms = roleSearchTerms(query, item);
  return new Set(
    openings.flatMap((opening, index) =>
      !terms.length || openingMatchesTerms(opening.text, terms) ? [index] : [],
    ),
  );
}

function filterMapPlacements(
  item: PublicMapFieldItem,
  matchingIndexes: ReadonlySet<number>,
): PublicMapFieldItem {
  if (!item.mapPlacements?.length) {
    return item;
  }
  const mapPlacements = item.mapPlacements.flatMap((placement) => {
    if (!placement.openingIndexes) {
      return [placement];
    }
    const openingIndexes = placement.openingIndexes.filter((index) =>
      matchingIndexes.has(index),
    );
    return openingIndexes.length
      ? [{ ...placement, count: openingIndexes.length, openingIndexes }]
      : [];
  });
  return {
    ...item,
    geometry: mapPlacements.length === 1 ? mapPlacements[0]!.geometry : null,
    mapPlacements,
  };
}

/** Return the source-owned openings relevant to the current public map query. */
export function filterPublicMapItemOpenings(
  item: PublicMapItem,
  query: string,
): readonly PublicMapOpening[] {
  const openings = item.openings ?? [];
  if (
    item.objectType !== "organization" ||
    openings.length === 0 ||
    searchTerms(query).length === 0
  ) {
    return openings;
  }

  const terms = roleSearchTerms(query, item);
  return terms.length === 0
    ? openings
    : openings.filter((opening) =>
        openingMatchesTerms(openingSearchText(opening), terms),
      );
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
  if (item.openings?.length) {
    projected.openingSearch = item.openings.map((opening) => ({
      id: opening.id,
      text: [...new Set(searchTerms(openingSearchText(opening)))].join(" "),
    }));
  }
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
    if (
      query.length > 0 &&
      !query.every((term) => item.searchText.includes(term))
    ) {
      return [];
    }
    if (
      item.objectType !== "organization" ||
      !item.openingSearch?.length ||
      query.length === 0
    ) {
      return [projectFieldItemForLayers(item, layers)];
    }

    const matchingIndexes = matchingOpeningIndexes(item, query.join(" "));
    const matchingOpeningCount = matchingIndexes.size;
    if (matchingOpeningCount === 0) {
      return [];
    }
    return [
      projectFieldItemForLayers(
        filterMapPlacements(
          { ...item, recordCount: matchingOpeningCount },
          matchingIndexes,
        ),
        layers,
      ),
    ];
  });
}

export function isPublicMapObjectInspectorProjection(
  value: Parameters<typeof validateQueryProjection>[0],
): value is PublicMapObjectInspectorProjection {
  if (validateQueryProjection(value).length > 0 || !isRecord(value)) {
    return false;
  }
  if (value["kind"] !== "object-inspector") {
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
