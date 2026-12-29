import "server-only";

import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";

import type { WeekRow } from "./contracts";
import {
  MARK_LENGTH,
  matchesAfter,
  type NewMatch,
  type NewsCursor,
  type NewsItem,
  type NewsTopic,
  NEWS_PAGE,
  readCursor,
  untold,
  WATCHED_SAVES,
  writeCursor,
} from "./news";
import { matchSearches, savedChange } from "./service";

import { firestoreAlertsStore } from "@/alerts/store";
import type { FirstSeenLedger } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { findPublicEvent } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import {
  fundingProgramIds,
  fundingProgramPath,
  type FundingSearch,
  getOpenFunding,
  listOpenFunding,
  searchFunding,
} from "@/funding/catalog";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { findPublicJob } from "@/jobs/publicIndex";
import { readPublishedJob } from "@/jobs/publicRead";
import { markOf } from "@/lib/markOf";
import { agentPageUrl } from "@/lib/publicPages";
import type { ListingReads } from "@/listings/kept";
import { listingSavedAs } from "@/listings/kinds";
import { readHiddenKeys } from "@/next-steps/hiddenRows";
import { openingSavedAs } from "@/next-steps/openingSaves";
import { readSavedOpenings } from "@/next-steps/savedOpenings";
import { loadNextSteps } from "@/next-steps/service";
import { jobKey } from "@/publicData/jobIds";
import { roleKeyOf } from "@/queries/jobListingPresentation";
import { getPublicMapObjectInspectors } from "@/search/publicMapRead";
import { todayIso } from "@/time/buffaloDate";

export interface NewsQuery {
  readonly topics: readonly NewsTopic[];
  /** What the last read answered with; null starts from now. */
  readonly cursor: string | null;
  readonly limit?: number | undefined;
  /** Matches first published longer ago than this are skipped. */
  readonly maxAgeMs?: number | undefined;
  /** One saved search by its id; all of the person's without it. */
  readonly search?: string | undefined;
  readonly funding?: FundingSearch | undefined;
}

export interface News {
  readonly news: NewsItem[];
  readonly cursor: string;
  readonly more: boolean;
  /** The cursor was too old or unreadable, so something may be skipped. */
  readonly missed: boolean;
}

/** `search` names no saved search of theirs: never one, or since removed. */
export class NoSuchSearch extends Error {
  override name = "NoSuchSearch";
}

/** What each topic is read from, for one person at one moment. */
interface NewsContext {
  readonly db: Firestore;
  readonly auth: Auth;
  readonly uid: string;
  readonly now: Date;
  readonly ledger: FirstSeenLedger;
  readonly published: ListingReads;
  readonly query: NewsQuery;
}

/** One topic's page, with what its cursor holds next. */
interface TopicRead<Topic extends NewsTopic> {
  readonly told: readonly NewsItem[];
  readonly state: NonNullable<NewsCursor[Topic]>;
  readonly more: boolean;
  readonly missed: boolean;
}

const iso = (time: string) => new Date(time).toISOString();

interface FoundMatch extends NewMatch {
  readonly row: WeekRow;
  readonly searches: { id: string; query: string }[];
}

function matchSource(
  row: WeekRow,
  { published, now }: NewsContext,
): string | null {
  return row.jobId === null
    ? (findPublicEvent(
        listingSavedAs(row.itemId)?.id ?? row.itemId,
        published.events,
      )?.sourceUrl ?? null)
    : (readPublishedJob(row.jobId, now, published.jobs)?.sourceUrl ?? null);
}

/** New jobs and events for their saved searches. */
async function readMatches(
  context: NewsContext,
  from: NonNullable<NewsCursor["match"]> | null,
  limit: number,
): Promise<TopicRead<"match">> {
  const { db, auth, uid, now, ledger, published, query } = context;
  const [all, hidden] = await Promise.all([
    firestoreAlertsStore(db, auth).listSearches(uid),
    readHiddenKeys(db, uid),
  ]);
  const searches = query.search
    ? all.filter(({ id }) => id === query.search)
    : all;
  if (query.search && !searches.length) {
    throw new NoSuchSearch(query.search);
  }
  // One role or event that several searches match is one thing to tell.
  const found = new Map<string, FoundMatch>();
  if (from) {
    const matched = matchSearches({
      published,
      ledger,
      searches,
      hidden,
      asOf: new Date(ledger.updatedAt),
      rowsPerSearch: Infinity,
    });
    for (const { id, query: words, rows } of matched.searches) {
      for (const row of rows) {
        const mark = markOf(
          MARK_LENGTH.match,
          row.jobId === null
            ? row.key
            : `role:${roleKeyOf(row.organization, row.title)}`,
        );
        const search = { id, query: words };
        const at = iso(row.firstSeenAt);
        const known = found.get(mark);
        found.set(mark, {
          mark,
          // Each search shows its own newest opening of a role; tell the newest.
          ...(known && known.at >= at
            ? { at: known.at, row: known.row }
            : { at, row }),
          searches: [...(known?.searches ?? []), search],
        });
      }
    }
  }
  const step = matchesAfter({
    matches: [...found.values()],
    from,
    ledgerAt: iso(ledger.updatedAt),
    limit,
    notBefore:
      query.maxAgeMs === undefined
        ? undefined
        : new Date(Math.max(0, now.getTime() - query.maxAgeMs)).toISOString(),
  });
  return {
    ...step,
    told: step.told.map(({ at, row, searches: matching, mark }) => ({
      id: `match_${markOf(16, mark, at)}`,
      topic: "match",
      at,
      data: {
        kind: row.kind,
        title: row.title,
        organization: row.organization,
        url: agentPageUrl(row.path),
        sourceUrl: matchSource(row, context),
        details: row.details,
        firstSeenAt: at,
        searches: matching,
      },
    })),
  };
}

/** Half names the save, half what became of it. */
const HALF = MARK_LENGTH.saved / 2;

/** The page each saved thing was read from, for the ones that have one now. */
async function savedSourceUrls(
  ids: readonly string[],
  { published, now }: NewsContext,
): Promise<(id: string) => string | null> {
  const onMap = ids.filter((id) => {
    const kind = listingSavedAs(id)?.kind;
    return kind !== "job" && kind !== "funding" && !openingSavedAs(id);
  });
  const { found } = await readSavedOpenings(ids, now);
  const items = onMap.length ? await getPublicMapObjectInspectors(onMap) : null;
  return (id) => {
    if (openingSavedAs(id)) {
      return found.get(id)?.sourceUrl ?? null;
    }
    const listing = listingSavedAs(id);
    if (listing?.id && listing.kind === "job") {
      const job = findPublicJob(listing.id, now, published.jobs);
      return job
        ? (readPublishedJob(jobKey(job), now, published.jobs)?.sourceUrl ??
            null)
        : null;
    }
    return listing?.id && listing.kind === "funding"
      ? (getOpenFunding(listing.id, todayIso(now))?.sourceUrl ?? null)
      : (items?.get(id)?.data.item.sourceUrl ?? null);
  };
}

/** What changed on, or happened to, the things they saved. */
async function readSaved(
  context: NewsContext,
  marks: NonNullable<NewsCursor["saved"]> | null,
  limit: number,
): Promise<TopicRead<"saved">> {
  const { uid, now, published } = context;
  const { items } = await loadNextSteps(uid, published, now);
  // One we can't check right now says nothing, so what was told of it stands.
  const unchecked = new Set<string>();
  const standing = items.slice(0, WATCHED_SAVES).flatMap((item) => {
    const change = savedChange(item);
    if (!change) {
      return [];
    }
    const thing = markOf(HALF, item.id, item.savedAt);
    if (change.change === "unchecked") {
      unchecked.add(thing);
      return [];
    }
    const facts =
      // A weekly night's next date moves every week without a change.
      item.now && item.now.kind !== "event"
        ? [item.now.date, item.now.detail, item.now.opensAt]
        : [];
    const state = markOf(
      HALF,
      change.change,
      ...(change.changed ?? []),
      ...facts.map((fact) => fact ?? ""),
    );
    return [
      {
        mark: thing + state,
        item: {
          id: `saved_${markOf(16, item.id, item.savedAt, state)}`,
          was: change,
          kind: change.change,
          path: item.now?.path ?? item.href,
        },
      },
    ];
  });
  const step = untold({
    standing,
    marks,
    unsure: (mark) => unchecked.has(mark.slice(0, HALF)),
    limit,
  });
  const sourceUrl = await savedSourceUrls(
    step.told.map(({ was }) => was.id),
    context,
  );
  return {
    ...step,
    told: step.told.map(({ id, was, kind, path }) => ({
      id,
      topic: "saved",
      at: now.toISOString(),
      data: {
        kind: was.kind,
        title: was.title,
        organization: was.organization,
        // An opening with no page here links the person to their Saved.
        url: agentPageUrl(path.startsWith("/") ? path : "/saved"),
        sourceUrl: sourceUrl(was.id),
        change: kind,
        changed: was.changed ?? [],
        was: was.was,
        now: was.now,
      },
    })),
  };
}

const fundingMark = (id: string) => markOf(MARK_LENGTH.funding, id);

/** Funding programs that take applications now and didn't, or weren't listed, before. */
function readFunding(
  { now, query }: NewsContext,
  marks: NonNullable<NewsCursor["funding"]> | null,
  limit: number,
): TopicRead<"funding"> {
  const today = todayIso(now);
  const open = listOpenFunding(today).filter(
    ({ status }) => status !== "upcoming",
  );
  const wanted = new Set(
    searchFunding(query.funding ?? {}, today).map(({ id }) => id),
  );
  const held = new Set(fundingProgramIds().map((id) => fundingMark(id)));
  const step = untold({
    standing: open
      .filter(({ id }) => wanted.has(id))
      .map((program) => ({ mark: fundingMark(program.id), item: program })),
    marks,
    // A server on an older list doesn't show that a program closed.
    unsure: (mark) => !held.has(mark),
    limit,
  });
  return {
    ...step,
    // One they didn't ask for is known too: it can't become news by an edit.
    state: [
      ...new Set([
        ...step.state,
        ...open
          .filter(({ id }) => !wanted.has(id))
          .map(({ id }) => fundingMark(id)),
      ]),
    ],
    told: step.told.map((program) => ({
      id: `funding_${markOf(16, program.id, program.deadline ?? "")}`,
      topic: "funding",
      at: now.toISOString(),
      data: {
        kind: program.kind,
        title: program.name,
        organization: program.organizer.name,
        url: agentPageUrl(fundingProgramPath(program.id)),
        sourceUrl: program.sourceUrl,
        deadline: program.deadline,
        details: program.facts.flatMap(({ field, text }) =>
          field === "award" ? [text] : [],
        ),
      },
    })),
  };
}

/**
 * What is new for one person since `cursor`, and the cursor to ask with next.
 * Read only, and nothing is stored: the same cursor always means the same
 * place, and a kept one never hears the same thing twice.
 */
export async function readNews(
  db: Firestore,
  auth: Auth,
  uid: string,
  query: NewsQuery,
  now: Date,
  ledger: FirstSeenLedger = FIRST_SEEN_LEDGER,
): Promise<News> {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const context: NewsContext = {
    db,
    auth,
    uid,
    now,
    ledger,
    published: { jobs, events },
    query,
  };
  const kept = query.cursor === null ? null : readCursor(query.cursor);
  let next: NewsCursor = {};
  const items: NewsItem[] = [];
  let more = false;
  let missed = false;
  const limit = Math.min(query.limit ?? NEWS_PAGE, NEWS_PAGE);
  const add = <Topic extends NewsTopic>(
    topic: Topic,
    read: TopicRead<Topic>,
  ): NonNullable<NewsCursor[Topic]> => {
    items.push(...read.told);
    more ||= read.more;
    // A cursor that doesn't hold this topic can't say where it left off.
    missed ||= read.missed || (query.cursor !== null && !kept?.[topic]);
    return read.state;
  };
  if (query.topics.includes("match")) {
    next = {
      ...next,
      match: add(
        "match",
        await readMatches(context, kept?.match ?? null, limit),
      ),
    };
  }
  if (query.topics.includes("saved")) {
    const left = limit - items.length;
    next = {
      ...next,
      saved: add("saved", await readSaved(context, kept?.saved ?? null, left)),
    };
  }
  if (query.topics.includes("funding")) {
    const left = limit - items.length;
    next = {
      ...next,
      funding: add(
        "funding",
        readFunding(context, kept?.funding ?? null, left),
      ),
    };
  }
  return { news: items, cursor: writeCursor(next), more, missed };
}
