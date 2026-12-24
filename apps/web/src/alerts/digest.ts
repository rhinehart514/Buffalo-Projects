import type { DigestFrequency, SavedSearch } from "./contracts";
import type { Subscriber } from "./store";

import type { FirstSeenEntries, FirstSeenLedger } from "@/changes/firstSeen";
import type { SavedEventAlert } from "@/events/changeAlerts";
import type { Interest, InterestMatch } from "@/interest/contracts";
import { matchInterests } from "@/interest/matches";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import type { BuffaloNowProjection } from "@/queries/buffaloNow";
import { renderBuffaloNowMap } from "@/search/data";
import {
  interpretPublicSearchQuery,
  RERANK,
  rerankPublicSearchHits,
} from "@/search/publicSearchJev";
import type { PublicSearchIntent } from "@/search/searchContract";
import { matchPublicSearch } from "@/search/searchMatching";
import {
  hitKey,
  type PublicSearchHit,
  type SearchCatalog,
} from "@/search/searchResults";
import type { PublicMapItem } from "@/search/types";
import type { JevRunner } from "@/services/jev";
import { DAY_MS } from "@/time/duration";
import { logger } from "@/utils/logger";

// New records come from the first-seen ledger (the typed diff folded over
// time). Each saved search's stored intent filters them with the same ranker
// Map search uses; Jev then judges every surviving candidate, and only
// confident fits reach an inbox.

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

/** What an email must remember about "tell me" interests once it is out. */
export interface InterestMark {
  /** Listing ids told so far, by interest key, including this email's. */
  sent: Record<string, string[]>;
  /** Interest keys still live, so the record never outgrows them. */
  liveKeys: string[];
  /** Ledger time the interests were checked through. */
  checkedThrough: string;
}

export interface Digest {
  uid: string;
  searches: SearchDigest[];
  eventAlerts: SavedEventAlert[];
  /** New listings for what the person asked to be told about. */
  interestMatches: InterestMatch[];
  /** Set when this run checked the person's interests; null otherwise. */
  interestMark: InterestMark | null;
  /** Ledger time the searches were checked through; null when not due. */
  checkedThrough: string | null;
}

export function isDigestDue(
  subscriber: Subscriber,
  ledgerUpdatedAt: string,
): boolean {
  const { frequency, checkedThrough } = subscriber.preferences;
  if (subscriber.searches.length === 0) {
    return false;
  }
  return cadenceDue(frequency, checkedThrough, ledgerUpdatedAt);
}

/** Whether a check is owed: never checked, or the cadence has passed. */
export function cadenceDue(
  frequency: DigestFrequency,
  checkedThrough: string | null,
  ledgerUpdatedAt: string,
): boolean {
  if (frequency === "off") {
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
  hidden: ReadonlySet<string> = new Set(),
): Promise<SearchDigest> {
  const { catalog, precise, widened } = matchPublicSearch(
    items,
    search.intent,
    search.layers,
    judge !== null,
  );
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
    .filter((hit) => !hidden.has(hitKey(hit)))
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
  /** Live "notify" interests of anyone; only people with a verified address get mail. */
  interests?: readonly Interest[];
  /** What each person was already told, and when they were last checked. */
  interestState?: ReadonlyMap<
    string,
    { sent: Record<string, string[]>; checkedThrough: string | null }
  >;
  /**
   * Alert settings of people who have no saved search. Someone with no alert
   * settings at all hears weekly: the cadence the email door's alert uses.
   */
  interestFrequency?: ReadonlyMap<string, DigestFrequency>;
  now?: Date;
}

/** The cadence for people who asked to be told and never set one. */
export const INTEREST_DEFAULT_FREQUENCY: DigestFrequency = "weekly";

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
  const byUid = new Map<string, Digest>();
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
          await matchSavedSearch(
            newSince(since),
            search,
            input.judge,
            new Set(subscriber.hiddenKeys),
          ),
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
      const digest: Digest = {
        uid: subscriber.uid,
        searches,
        eventAlerts,
        interestMatches: [],
        interestMark: null,
        checkedThrough: due ? through : null,
      };
      digests.push(digest);
      byUid.set(subscriber.uid, digest);
    }
  }
  addInterestMatches(input, digests, byUid, through);
  return { digests, reinterpreted };
}

function addInterestMatches(
  input: DigestInput,
  digests: Digest[],
  byUid: Map<string, Digest>,
  through: string,
): void {
  const all = input.interests ?? [];
  if (all.length === 0) {
    return;
  }
  const now = input.now ?? new Date();
  const preferenceOf = new Map(
    input.subscribers.map((subscriber) => [
      subscriber.uid,
      subscriber.preferences.frequency,
    ]),
  );
  const perPerson = new Map<string, Interest[]>();
  for (const interest of all) {
    perPerson.set(interest.uid, [
      ...(perPerson.get(interest.uid) ?? []),
      interest,
    ]);
  }
  for (const [uid, interests] of perPerson) {
    const state = input.interestState?.get(uid) ?? {
      sent: {},
      checkedThrough: null,
    };
    const frequency =
      preferenceOf.get(uid) ??
      input.interestFrequency?.get(uid) ??
      INTEREST_DEFAULT_FREQUENCY;
    if (!cadenceDue(frequency, state.checkedThrough, through)) {
      continue;
    }
    const matches = matchInterests({
      interests,
      jobs: input.projection.data.jobs,
      events: input.projection.data.events,
      ledger: input.ledger,
      now,
      told: state.sent,
    });
    const sent = { ...state.sent };
    for (const match of matches) {
      sent[match.interestKey] = [...(sent[match.interestKey] ?? []), match.id];
    }
    const interestMark: InterestMark = {
      sent,
      liveKeys: interests.map(
        (interest) => `${interest.target.kind}:${interest.target.id}`,
      ),
      checkedThrough: through,
    };
    const existing = byUid.get(uid);
    if (existing) {
      existing.interestMatches = matches;
      existing.interestMark = interestMark;
      continue;
    }
    const digest: Digest = {
      uid,
      searches: [],
      eventAlerts: [],
      interestMatches: matches,
      interestMark,
      checkedThrough: null,
    };
    digests.push(digest);
    byUid.set(uid, digest);
  }
}

export function hasContent(digest: Digest): boolean {
  return (
    digest.interestMatches.length > 0 ||
    digest.eventAlerts.length > 0 ||
    digest.searches.some((search) => search.entries.length > 0)
  );
}
