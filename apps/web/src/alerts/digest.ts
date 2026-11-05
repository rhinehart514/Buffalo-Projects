import type { SavedSearch } from "./contracts";
import type { Subscriber } from "./store";

import type { SavedEventAlert } from "@/changes/alerts";
import type { FirstSeenEntries, FirstSeenLedger } from "@/changes/firstSeen";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { renderBuffaloNowMap } from "@/map/data";
import { rankPublicMapItems } from "@/map/publicSearch";
import { type PublicSearchIntent } from "@/map/searchContract";
import {
  interpretPublicSearchQuery,
  RERANK,
  rerankPublicSearchHits,
} from "@/map/publicSearchJev";
import {
  checkHits,
  hitKey,
  searchCatalog,
  type PublicSearchHit,
  type SearchCatalog,
} from "@/map/searchResults";
import type { PublicMapItem } from "@/map/types";
import type { BuffaloNowProjection } from "@/queries/buffaloNow";
import type { JevRunner } from "@/services/jev";
import { logger } from "@/utils/logger";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SAVED-SEARCH DIGEST
// New records come from the first-seen ledger (the typed diff folded over
// time). Each saved search's stored intent filters them with the same ranker
// Map search uses; Jev then judges every surviving candidate, and only
// confident fits reach an inbox.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const DAY_MS = 86_400_000;

export const DIGEST = {
  maxEntriesPerSearch: 5,
  /** A long-idle or brand-new subscriber hears about two weeks at most. */
  maxLookbackDays: 14,
  /** Weekly means at least this long since the last check (refresh time drifts). */
  weeklyIntervalDays: 6.5,
  /**
   * An email interrupts someone, so a candidate needs Jev's "fits the
   * request" verdict, the same bar search uses to accept a result. Partial
   * fits that search would still show never reach an inbox.
   */
  relevanceAccept: RERANK.relevance.accept,
} as const;

/**
 * Judges candidates for one saved search. Production reuses search's own
 * rerank; without a runner, the digest keeps the typed filters' precise
 * matches alone.
 */
export type RelevanceJudge = (
  catalog: SearchCatalog,
  precise: readonly PublicSearchHit[],
  intent: PublicSearchIntent,
  widened: readonly PublicSearchHit[],
) => Promise<PublicSearchHit[]>;

export function jevRelevanceJudge(run: JevRunner): RelevanceJudge {
  return (catalog, precise, intent, widened) =>
    rerankPublicSearchHits(catalog, precise, intent, run, widened);
}

export interface DigestEntry {
  kind: "job" | "event";
  title: string;
  organization: string;
  /** Date, place, and pay as published; empty when the source is silent. */
  details: string[];
  /** Site-relative detail path. */
  path: string;
  /** Jev's relevance, 0..1; null when no judge ran. */
  relevance: number | null;
}

export interface SearchDigest {
  searchId: string;
  query: string;
  entries: DigestEntry[];
  /** Candidates the typed filters passed, before judgment. */
  candidates: number;
  judged: boolean;
}

export interface Digest {
  uid: string;
  searches: SearchDigest[];
  eventAlerts: SavedEventAlert[];
  /** Ledger time the searches were checked through; null when not due. */
  checkedThrough: string | null;
}

export function isDigestDue(
  subscriber: Subscriber,
  ledgerUpdatedAt: string,
): boolean {
  const { frequency, checkedThrough } = subscriber.preferences;
  if (frequency === "off" || subscriber.searches.length === 0) {
    return false;
  }
  if (checkedThrough === null) {
    return true;
  }
  if (frequency === "daily") {
    return checkedThrough < ledgerUpdatedAt;
  }
  return (
    Date.parse(ledgerUpdatedAt) - Date.parse(checkedThrough) >=
    DIGEST.weeklyIntervalDays * DAY_MS
  );
}

/** When a saved search starts counting: its creation or the last check. */
export function searchSince(
  search: SavedSearch,
  checkedThrough: string | null,
  ledgerUpdatedAt: string,
): string {
  const floor = new Date(
    Date.parse(ledgerUpdatedAt) - DIGEST.maxLookbackDays * DAY_MS,
  ).toISOString();
  return [search.createdAt, checkedThrough ?? "", floor].reduce(
    (latest, value) => (value > latest ? value : latest),
  );
}

function presentSince(entries: FirstSeenEntries, since: string): Set<string> {
  const threshold = Date.parse(since);
  return new Set(
    Object.entries(entries)
      .filter(
        ([, entry]) =>
          entry.removedAt === null && Date.parse(entry.firstSeenAt) > threshold,
      )
      .map(([key]) => key),
  );
}

/**
 * Map items holding only records first seen after `since`: a hiring
 * organization carries just its new openings, so a match can only be new.
 */
export function newMapItems(
  projection: BuffaloNowProjection,
  ledger: FirstSeenLedger,
  since: string,
): PublicMapItem[] {
  const jobs = presentSince(ledger.jobs, since);
  const events = presentSince(ledger.events, since);
  return renderBuffaloNowMap({
    ...projection,
    data: {
      ...projection.data,
      // The projection already drops opted-out employers; a digest is an
      // email that can't be recalled, so check again.
      jobs: projection.data.jobs.filter(
        (job) => jobs.has(job.id) && !isEmployerNameOptedOut(job.employer),
      ),
      events: projection.data.events.filter(
        (event) => Boolean(event.upcomingDate) && events.has(event.id),
      ),
    },
  });
}

/** One digest line per hit: a posting under its employer, or an event. */
function entryFor(
  catalog: SearchCatalog,
  hit: PublicSearchHit,
): DigestEntry | null {
  const item = catalog.item(hit.itemId);
  if (!item) {
    return null;
  }
  const relevance = hit.relevance?.score ?? null;
  const opening = catalog.opening(hit);
  if (opening) {
    return {
      kind: "job",
      title: opening.title,
      // A hiring item's title is the employer; its `organization` is a count.
      organization: item.title,
      details: [opening.locationLabel, opening.compensation ?? ""].filter(
        Boolean,
      ),
      path: opening.detailPath,
      relevance,
    };
  }
  if (item.kind !== "event") {
    return null;
  }
  return {
    kind: "event",
    title: item.title,
    organization: item.organization,
    details: item.facts.filter(Boolean).slice(0, 2),
    path: item.detailPath ?? `/events?item=${encodeURIComponent(item.id)}`,
    relevance,
  };
}

/**
 * Typed filters first (the saved intent through search's precise ranker, and
 * its broad recall for the judge), then one Jev judgment over every
 * candidate. Only accepted verdicts make the digest.
 */
export async function matchSavedSearch(
  items: readonly PublicMapItem[],
  search: SavedSearch,
  judge: RelevanceJudge | null,
): Promise<SearchDigest> {
  const catalog = searchCatalog(items);
  const precise = checkHits(
    catalog,
    rankPublicMapItems(items, search.intent, search.layers),
    search.intent,
  );
  const widened = judge
    ? checkHits(
        catalog,
        rankPublicMapItems(items, search.intent, search.layers, "broad").slice(
          0,
          RERANK.pool * RERANK.perOrganization,
        ),
        search.intent,
      )
    : [];
  const candidates = new Set([...precise, ...widened].map(hitKey));
  let kept: readonly PublicSearchHit[] = precise;
  let judged = false;
  if (judge && candidates.size) {
    try {
      kept = (await judge(catalog, precise, search.intent, widened)).filter(
        (hit) =>
          hit.relevance !== null &&
          hit.relevance.score >= DIGEST.relevanceAccept,
      );
      judged = true;
    } catch (error) {
      logger.warn("Jev judgment failed; keeping precise matches", {
        search: search.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
  const entries = kept
    .map((hit) => entryFor(catalog, hit))
    .filter((entry): entry is DigestEntry => entry !== null)
    .slice(0, DIGEST.maxEntriesPerSearch);
  return {
    searchId: search.id,
    query: search.query,
    entries,
    candidates: candidates.size,
    judged,
  };
}

export interface DigestInput {
  subscribers: readonly Subscriber[];
  projection: BuffaloNowProjection;
  ledger: FirstSeenLedger;
  savedEventAlerts: readonly SavedEventAlert[];
  judge: RelevanceJudge | null;
  /** Re-reads a search Jev could not interpret when it was saved. */
  interpret: InterpretSavedSearch | null;
}

export type InterpretSavedSearch = (
  search: SavedSearch,
) => Promise<SavedSearch | null>;

/** A saved search whose intent came from the local parser, re-read by Jev. */
export function jevReinterpreter(run: JevRunner): InterpretSavedSearch {
  return async (search) => {
    const { intent, mode } = await interpretPublicSearchQuery(
      search.query,
      [],
      {
        run,
        spendBudget: () => Promise.resolve(true),
      },
    );
    return mode === "jev" ? { ...search, intent, mode } : null;
  };
}

export interface DigestRun {
  digests: Digest[];
  /** Searches whose intent Jev upgraded from the local parser this run. */
  reinterpreted: Array<{ uid: string; search: SavedSearch }>;
}

export async function buildDigests(input: DigestInput): Promise<DigestRun> {
  const itemsSince = new Map<string, PublicMapItem[]>();
  const newSince = (since: string) => {
    let items = itemsSince.get(since);
    if (!items) {
      items = newMapItems(input.projection, input.ledger, since);
      itemsSince.set(since, items);
    }
    return items;
  };
  const alertsById = new Map<string, SavedEventAlert>(
    input.savedEventAlerts.map((alert) => [alert.savedItemId, alert]),
  );
  const through = input.ledger.updatedAt;
  const digests: Digest[] = [];
  const reinterpreted: DigestRun["reinterpreted"] = [];

  for (const subscriber of input.subscribers) {
    const due = isDigestDue(subscriber, through);
    const searches: SearchDigest[] = [];
    if (due) {
      for (const saved of subscriber.searches) {
        let search = saved;
        if (search.mode === "local" && input.interpret) {
          const upgraded = await input.interpret(search);
          if (upgraded) {
            search = upgraded;
            reinterpreted.push({ uid: subscriber.uid, search });
          }
        }
        const since = searchSince(
          search,
          subscriber.preferences.checkedThrough,
          through,
        );
        searches.push(
          await matchSavedSearch(newSince(since), search, input.judge),
        );
      }
    }
    const eventAlerts = subscriber.preferences.savedEventAlerts
      ? subscriber.savedEventIds.flatMap((id) => {
          const alert = alertsById.get(id);
          return alert ? [alert] : [];
        })
      : [];
    if (due || eventAlerts.length) {
      digests.push({
        uid: subscriber.uid,
        searches,
        eventAlerts,
        checkedThrough: due ? through : null,
      });
    }
  }
  return { digests, reinterpreted };
}

export function hasContent(digest: Digest): boolean {
  return (
    digest.eventAlerts.length > 0 ||
    digest.searches.some((search) => search.entries.length > 0)
  );
}
