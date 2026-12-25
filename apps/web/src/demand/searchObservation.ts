import {
  searchOutcome,
  type FinishedSearch,
  type LookedForKind,
} from "@/demand/lookedFor";
import type { SearchDemandInput } from "@/demand/record";
import { TAXONOMY_WORDS } from "@/demand/taxonomy";
import { filterTerm, termsNamedIn } from "@/demand/terms";
import type {
  PublicSearchFilters,
  PublicSearchResponse,
  PublicSearchResult,
} from "@/search/searchContract";
import type { PublicMapItem } from "@/search/types";

function words(value: string | null | undefined): string[] {
  return (value ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter((word) => word.length >= 3);
}

/**
 * Words the public site already shows: titles, organizations, places, facts,
 * opening titles, and skills, plus the taxonomy's own words. Long free text
 * (summaries, descriptions) is left out.
 */
export function publicVocabulary(items: readonly PublicMapItem[]): Set<string> {
  const vocabulary = new Set(TAXONOMY_WORDS.filter((word) => word.length >= 3));
  for (const item of items) {
    for (const text of [
      item.title,
      item.organization,
      item.locationLabel,
      ...item.facts,
      ...(item.openings ?? []).flatMap((opening) => [
        opening.title,
        opening.locationLabel,
        ...opening.skills,
      ]),
    ]) {
      for (const word of words(text)) {
        vocabulary.add(word);
      }
    }
  }
  return vocabulary;
}

/**
 * Records a search returned, counting each matching opening at an employer
 * (one result can hold dozens) and each event or place once.
 */
export function countRecords(results: readonly PublicSearchResult[]): number {
  return results.reduce(
    (total, result) =>
      total +
      (result.kind === "organization" ? result.matchingOpenings || 1 : 1),
    0,
  );
}

export function observePublicMapSearch(
  response: PublicSearchResponse,
  items: readonly PublicMapItem[],
): SearchDemandInput {
  return {
    query: response.query,
    filters: response.filters,
    mode: response.mode,
    layers: response.layers,
    resultCount: countRecords(response.results),
    vocabulary: publicVocabulary(items),
  };
}

const LAYER_KINDS = new Map<string, LookedForKind>([
  ["job", "job"],
  ["event", "event"],
  ["place", "organization"],
]);

/** The one kind a search was limited to, or `any`. */
function kindOfLayers(layers: readonly string[]): LookedForKind {
  const [only, ...rest] = layers;
  return (rest.length ? undefined : LAYER_KINDS.get(only ?? "")) ?? "any";
}

/**
 * A search in plain words across jobs, events and places, as it is counted
 * by day: on the map, and by an agent through find_what_matters.
 */
export function finishedPublicSearch({
  query,
  layers,
  filters,
  results,
}: {
  /** Read for listed terms, never kept. */
  query: string;
  layers: readonly string[];
  filters: Pick<
    PublicSearchFilters,
    | "resultTypes"
    | "sectors"
    | "workModes"
    | "employmentTypes"
    | "entryLevel"
    | "noDegree"
  >;
  results: number;
}): FinishedSearch {
  const outcome = searchOutcome(results);
  const kind = kindOfLayers(
    filters.resultTypes.length ? filters.resultTypes : layers,
  );
  return {
    kind,
    outcome,
    terms:
      outcome === "found"
        ? []
        : termsNamedIn(kind, query, [
            ...filters.sectors.map((value) => filterTerm("sector", value)),
            ...filters.workModes.map((value) => filterTerm("work", value)),
            ...filters.employmentTypes.map((value) =>
              filterTerm("type", value),
            ),
            ...(filters.entryLevel ? ["entry-level"] : []),
            ...(filters.noDegree ? ["no-degree"] : []),
          ]),
  };
}
