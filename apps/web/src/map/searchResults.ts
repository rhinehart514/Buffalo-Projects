// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEARCH RESULTS
// Search ranks postings, events, and places one by one. People read jobs by
// employer, so matching postings are grouped under their organization, whose
// map marker stays the result's identity.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { eventTimePresentation } from "./eventPresentation";
import type { RankedHit } from "./publicSearch";
import { listingChecks, postingChecks } from "./searchChecks";
import type { PublicSearchIntent } from "./searchContract";
import type {
  CriterionCheck,
  OrganizationResult,
  PublicSearchRelevance,
  PublicSearchResult,
  SearchImage,
  SearchPosting,
} from "./searchContract";
import type { PublicMapItem, PublicMapOpening } from "./types";

/** A ranked hit with Jev's judgment (when judged) and its criterion checks. */
export interface PublicSearchHit extends RankedHit {
  relevance: PublicSearchRelevance | null;
  checks: CriterionCheck[];
}

/** The most matching postings shown under one organization. */
export const POSTINGS_PER_ORGANIZATION = 5;

export function hitKey(hit: RankedHit): string {
  return hit.postingId === null
    ? hit.itemId
    : `${hit.itemId}\u001f${hit.postingId}`;
}

export interface SearchCatalog {
  item: (id: string) => PublicMapItem | undefined;
  opening: (hit: RankedHit) => PublicMapOpening | undefined;
}

export function searchCatalog(items: readonly PublicMapItem[]): SearchCatalog {
  const byId = new Map(items.map((item) => [item.id, item]));
  const openings = new Map(
    items.flatMap((item) =>
      (item.openings ?? []).map(
        (opening) =>
          [
            hitKey({ itemId: item.id, postingId: opening.id, score: 0 }),
            opening,
          ] as const,
      ),
    ),
  );
  return {
    item: (id) => byId.get(id),
    opening: (hit) =>
      hit.postingId === null ? undefined : openings.get(hitKey(hit)),
  };
}

/** Attaches the code-checked criteria to each hit. */
export function checkHits(
  catalog: SearchCatalog,
  hits: readonly RankedHit[],
  intent: PublicSearchIntent,
): PublicSearchHit[] {
  return hits.flatMap((hit) => {
    const opening = catalog.opening(hit);
    if (opening) {
      return [
        { ...hit, relevance: null, checks: postingChecks(opening, intent) },
      ];
    }
    const item = catalog.item(hit.itemId);
    return item
      ? [{ ...hit, relevance: null, checks: listingChecks(item, intent) }]
      : [];
  });
}

function bestRelevance(
  current: PublicSearchRelevance | null,
  next: PublicSearchRelevance | null,
): PublicSearchRelevance | null {
  if (!next) {
    return current;
  }
  return !current || next.score > current.score ? next : current;
}

function wholeScore(score: number): number {
  return Math.max(1, Math.min(100, Math.round(score)));
}

function image(value: PublicMapItem["image"]): SearchImage | null {
  return value ? { src: value.src, alt: value.alt } : null;
}

function posting(
  opening: PublicMapOpening,
  hit: PublicSearchHit,
): SearchPosting {
  return {
    id: opening.id,
    title: opening.title,
    detailPath: opening.detailPath,
    sourceUrl: opening.sourceUrl,
    location: opening.locationLabel,
    pay: opening.compensation,
    score: wholeScore(hit.score),
    relevance: hit.relevance,
    checks: hit.checks,
  };
}

/**
 * Groups hits in their ranked order: an organization appears where its best
 * posting ranks and lists its best postings; events and places stand alone.
 * `limit` bounds results, not postings. `now` dates events ("Today", "Tomorrow").
 */
export function groupSearchResults(
  catalog: SearchCatalog,
  hits: readonly PublicSearchHit[],
  limit: number,
  now: Date,
): PublicSearchResult[] {
  const results: PublicSearchResult[] = [];
  const organizations = new Map<string, OrganizationResult>();
  for (const hit of hits) {
    const item = catalog.item(hit.itemId);
    if (!item) {
      continue;
    }
    const opening = catalog.opening(hit);
    if (item.kind === "job") {
      let group = organizations.get(item.id);
      if (!group) {
        if (results.length >= limit) {
          continue;
        }
        group = {
          kind: "organization",
          id: item.id,
          title: item.title,
          path: item.organizationPath ?? item.detailPath,
          location: item.locationLabel,
          logo: image(item.markerImage),
          score: wholeScore(hit.score),
          relevance: null,
          totalOpenings: item.openings?.length ?? 0,
          matchingOpenings: 0,
          postings: [],
        };
        organizations.set(item.id, group);
        results.push(group);
      }
      group.relevance = bestRelevance(group.relevance, hit.relevance);
      if (opening) {
        group.matchingOpenings += 1;
        if (group.postings.length < POSTINGS_PER_ORGANIZATION) {
          group.postings.push(posting(opening, hit));
        }
      }
      continue;
    }
    if (results.length >= limit) {
      continue;
    }
    results.push({
      kind: item.kind === "event" ? "event" : "place",
      id: item.id,
      title: item.title,
      organization: item.organization,
      location: item.locationLabel,
      date: item.date,
      when: item.eventTiming
        ? (eventTimePresentation(item, now)?.exactLabel ?? null)
        : null,
      image: image(item.image ?? item.markerImage),
      detailPath: item.detailPath,
      score: wholeScore(hit.score),
      relevance: hit.relevance,
      checks: hit.checks,
    });
  }
  return results;
}
