import type { JobHistory, JobHistoryRecord } from "./jobHistory";
import { sourceFirstCollected } from "./listedSpans";

import { canonicalTitle } from "@/jobs/normalize";
import { DAY_MS } from "@/time/duration";

/**
 * A posting gone for less than this and back under the same ID is read as a
 * collector miss (a page that failed to load, a feed that paged short), not a
 * repost: its spans are joined. Reopen gaps in the history cluster at zero to
 * three days, where no employer plausibly closes and reopens a requisition.
 */
export const MIN_ABSENCE_DAYS = 7;

/** How far back a closed posting with the same title makes a new one a repost. */
export const REPOST_LOOKBACK_DAYS = 120;

/** Listed this long without a break counts as long-running. */
export const LONG_RUNNING_DAYS = 60;

/**
 * The fewest open postings a share is shown for, so no group is read from a
 * handful of postings.
 */
export const MIN_REPOST_SAMPLE = 30;

export type RepostKind =
  /** First listing of this role in the lookback. */
  | "new"
  /** Came back under the same ID after at least `MIN_ABSENCE_DAYS` away. */
  | "relisted"
  /** A new ID for a title the same source closed in the lookback. */
  | "reposted";

export interface OpenPostingAge {
  key: string;
  record: JobHistoryRecord;
  kind: RepostKind;
  /** Whole days since the current listing began, misses joined. */
  days: number;
  /**
   * Times this posting came back: its own earlier listings when it was
   * relisted, one when it is a repost of a title the source closed, else 0.
   */
  returns: number;
  /**
   * The listing was already up the first time its source was read, so `days`
   * is a floor, not the real age.
   */
  ageIsFloor: boolean;
}

export interface RepostSummary {
  open: number;
  new: number;
  relisted: number;
  reposted: number;
  /** Open postings listed `LONG_RUNNING_DAYS` or more. */
  longRunning: number;
  /** Open postings whose age is a floor. */
  ageFloor: number;
  /** Same-ID returns under `MIN_ABSENCE_DAYS`, joined as collector misses. */
  joinedMisses: number;
}

export interface RepostReport {
  asOf: string;
  historyStart: string;
  total: RepostSummary;
  /** By sector, largest first; groups under `MIN_REPOST_SAMPLE` are omitted. */
  bySector: Array<{ sector: string } & RepostSummary>;
}

export interface OpenPostingAges {
  asOf: string;
  postings: OpenPostingAge[];
  /** Same-ID returns under `MIN_ABSENCE_DAYS`, joined as collector misses. */
  joinedMisses: number;
}

/**
 * Every open posting `where` admits, with how long its current listing has
 * run and whether it is new demand or the same role coming back: relisted
 * under the same ID after a real absence, or reposted under a new ID after
 * the source closed one with the same title. Pass a corrected history
 * (`correctJobHistory`) so board ID re-issues are merged first; otherwise
 * every re-issue reads as a repost.
 */
export function openPostingAges(
  history: JobHistory,
  where: (record: JobHistoryRecord) => boolean = (record) => record.regional,
): OpenPostingAges {
  const asOf = history.updatedAt;
  const now = Date.parse(asOf);
  const sourceStart = new Map(
    [...sourceFirstCollected(history)].map(([sourceId, listedAt]) => [
      sourceId,
      Date.parse(listedAt),
    ]),
  );

  const admitted = Object.entries(history.jobs).filter(([, record]) =>
    where(record),
  );
  // A title's closings only matter in the sources the admitted postings sit
  // in, so a page about one employer does not walk every other source's titles.
  const sources = new Set(admitted.map(([, record]) => record.sourceId));

  /** Closing times of each source and title's postings, any ID. */
  const closings = new Map<string, number[]>();
  for (const record of Object.values(history.jobs)) {
    if (!sources.has(record.sourceId)) {
      continue;
    }
    const group = roleKey(record);
    if (group === null) {
      continue;
    }
    for (const span of joinMisses(record).spans) {
      if (span.removedAt !== null) {
        const existing = closings.get(group);
        if (existing) {
          existing.push(span.removedAt);
        } else {
          closings.set(group, [span.removedAt]);
        }
      }
    }
  }

  let joinedMisses = 0;
  const postings: OpenPostingAge[] = [];
  for (const [key, record] of admitted) {
    const { spans, misses } = joinMisses(record);
    joinedMisses += misses;
    const current = spans.at(-1)!;
    if (current.removedAt !== null) {
      continue;
    }
    const group = roleKey(record);
    const reposted =
      spans.length === 1 &&
      group !== null &&
      (closings.get(group) ?? []).some(
        (closed) =>
          closed <= current.listedAt &&
          current.listedAt - closed <= REPOST_LOOKBACK_DAYS * DAY_MS,
      );
    postings.push({
      key,
      record,
      kind: spans.length > 1 ? "relisted" : reposted ? "reposted" : "new",
      days: Math.floor((now - current.listedAt) / DAY_MS),
      returns: spans.length - 1 + (reposted ? 1 : 0),
      ageIsFloor: current.listedAt === sourceStart.get(record.sourceId),
    });
  }
  return { asOf, postings, joinedMisses };
}

/**
 * Which open postings are new demand and which are the same role coming
 * back, in total and by sector (see `openPostingAges`). `where` narrows the
 * postings counted.
 */
export function repostReport(
  history: JobHistory,
  where: (record: JobHistoryRecord) => boolean = (record) => record.regional,
): RepostReport {
  const { asOf, postings, joinedMisses } = openPostingAges(history, where);
  const sectors = new Map<string, OpenPostingAge[]>();
  for (const posting of postings) {
    const sector = posting.record.sector;
    const existing = sectors.get(sector);
    if (existing) {
      existing.push(posting);
    } else {
      sectors.set(sector, [posting]);
    }
  }
  return {
    asOf,
    historyStart: history.snapshots[0] ?? asOf,
    total: { ...summarize(postings), joinedMisses },
    bySector: [...sectors]
      .filter(([, members]) => members.length >= MIN_REPOST_SAMPLE)
      .map(([sector, members]) => ({
        sector,
        ...summarize(members),
        joinedMisses: 0,
      }))
      .sort((left, right) => right.open - left.open),
  };
}

function summarize(postings: readonly OpenPostingAge[]): RepostSummary {
  const count = (kind: RepostKind) =>
    postings.filter((posting) => posting.kind === kind).length;
  return {
    open: postings.length,
    new: count("new"),
    relisted: count("relisted"),
    reposted: count("reposted"),
    longRunning: postings.filter((posting) => posting.days >= LONG_RUNNING_DAYS)
      .length,
    ageFloor: postings.filter((posting) => posting.ageIsFloor).length,
    joinedMisses: 0,
  };
}

function roleKey(record: JobHistoryRecord): string | null {
  const title = canonicalTitle(record.title);
  return title === null ? null : `${record.sourceId}\u0000${title}`;
}

interface Span {
  listedAt: number;
  removedAt: number | null;
}

/** A record's spans with absences under `MIN_ABSENCE_DAYS` joined. */
function joinMisses(record: JobHistoryRecord): {
  spans: Span[];
  misses: number;
} {
  const spans: Span[] = [];
  let misses = 0;
  for (const interval of record.intervals) {
    const span: Span = {
      listedAt: Date.parse(interval.listedAt),
      removedAt:
        interval.removedAt === null ? null : Date.parse(interval.removedAt),
    };
    const previous = spans.at(-1);
    if (
      previous?.removedAt != null &&
      span.listedAt - previous.removedAt < MIN_ABSENCE_DAYS * DAY_MS
    ) {
      previous.removedAt = span.removedAt;
      misses += 1;
    } else {
      spans.push(span);
    }
  }
  return { spans, misses };
}
