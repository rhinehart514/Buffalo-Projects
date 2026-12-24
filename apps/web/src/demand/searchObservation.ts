import type { DemandSurface } from "@/demand/contracts";
import type { SearchDemandInput } from "@/demand/record";
import { TAXONOMY_WORDS } from "@/demand/taxonomy";
import type {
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
  surface: DemandSurface,
): SearchDemandInput {
  return {
    query: response.query,
    filters: response.filters,
    mode: response.mode,
    layers: response.layers,
    resultCount: countRecords(response.results),
    vocabulary: publicVocabulary(items),
    surface,
  };
}
