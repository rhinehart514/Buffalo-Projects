import { parseLocalEventTiming } from "./eventTiming";
import { eventSourcePriority, type EventFeed } from "./feeds";
import { overlay } from "./merge";
import type { EventSourceRecord } from "./schema";
import { isVenueUnknown, streetKey } from "./venues";

import { candidatePairs, tokenSet } from "@/services/candidatePairs";
import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  decide,
  gate,
  mapLimited,
  noul,
  NoulAnswerSchema,
  type ConfidenceGate,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

/** Words every Buffalo event shares; they say nothing about identity. */
const EVENT_STOPWORDS = [
  "buffalo",
  "ny",
  "wny",
  "usa",
  "event",
  "events",
  "online",
  "virtual",
  "free",
];

/** Start times further apart than this cannot be the same event. */
const MAX_START_GAP_MINUTES = 60;

function startsClose(left: EventSourceRecord, right: EventSourceRecord) {
  const a = parseLocalEventTiming(left.dateOrCadence, left.startDate);
  const b = parseLocalEventTiming(right.dateOrCadence, right.startDate);
  if (a?.startMinutes == null || b?.startMinutes == null) {
    return true;
  }
  return Math.abs(a.startMinutes - b.startMinutes) <= MAX_START_GAP_MINUTES;
}

/**
 * Upcoming records from different sources on the same date whose names and
 * venues share enough words, and whose start times (when both state one) agree.
 */
export function eventCandidatePairs(
  records: readonly EventSourceRecord[],
  today: string,
) {
  return candidatePairs(records, {
    block: (record) =>
      record.startDate !== null && record.startDate >= today
        ? record.startDate
        : null,
    source: (record) => record.feedId ?? "curated",
    tokens: (record) =>
      tokenSet(
        `${record.name} ${isVenueUnknown(record.venue) ? "" : record.venue}`,
        EVENT_STOPWORDS,
      ),
    minScore: 0.4,
    minShared: 2,
    compatible: startsClose,
  });
}

/** The typed fields Jev compares; the date is not asked, blocking fixed it. */
function identity(record: EventSourceRecord) {
  return {
    name: record.name,
    when: record.dateOrCadence,
    venue: isVenueUnknown(record.venue) ? "(not stated)" : record.venue,
    host: record.host,
  };
}

export const SAME_EVENT_QUESTION = noul(
  "Do `a` and `b` describe the same real-world event: the same session, at the same place and time?",
  {
    true: "One gathering listed twice, possibly with different wording, a series prefix, or a differently written venue.",
    false:
      "Different sessions: different speakers, companies, or topics, or two events that only share a series, venue, or time.",
  },
);

/**
 * The reviewed threshold on Jev's same-event probability, calibrated on the
 * 23 live candidate pairs in __fixtures__/duplicate-pairs.json. Only `accept`
 * merges; the band between is listed in the report for a person.
 */
export const DUPLICATE_GATE: ConfidenceGate = { accept: 0.9, reject: 0.3 };

export function sameEventRequest(a: EventSourceRecord, b: EventSourceRecord) {
  return {
    state: { a: identity(a), b: identity(b) },
    questions: { same: SAME_EVENT_QUESTION },
  };
}

/**
 * Which record survives a merge. A structured feed (ics, Squarespace) states
 * its facts directly; a page source's facts are spans of the page that Jev
 * picked from code's candidates; a curated row is hand-typed and can go stale. Ties go to the feed
 * with the reviewed source priority (registry-only sources retain their existing order). A curated loser still lends its id, host,
 * family, type, audience, and image, exactly as a URL match does.
 */
export function eventAuthority(
  feeds: readonly EventFeed[],
): (record: EventSourceRecord) => number {
  // First index per id, as findIndex would return.
  const indexById = new Map<string, number>();
  for (const [index, feed] of feeds.entries()) {
    if (!indexById.has(feed.id)) {
      indexById.set(feed.id, index);
    }
  }
  return (record) => {
    const index =
      record.feedId === null ? undefined : indexById.get(record.feedId);
    if (index === undefined) {
      return 0;
    }
    return (
      (feeds[index]!.format === "page" ? 1_000 : 2_000) -
      (eventSourcePriority(feeds[index]!.id) ?? index)
    );
  };
}

export interface DuplicateMerge {
  winner: { id: string; feedId: string | null };
  loser: { id: string; feedId: string | null };
  /** The winner's id, or the curated loser's id when a curated row lent it. */
  publishedAs: string;
  score: number;
  probability: number;
  /**
   * "same-time-and-place": same date, same stated start time, and the same
   * street address (or the same host at the same named venue), merged by
   * code without asking Jev. "jev": Jev's probability cleared DUPLICATE_GATE.
   */
  basis: "same-time-and-place" | "jev";
}

export interface UnsurePair {
  left: string;
  right: string;
  score: number;
  probability: number;
}

export interface DedupeReport {
  candidatePairs: number;
  /** Pairs with no decision because Jev was unavailable. */
  pending: number;
  judgedDifferent: number;
  merges: DuplicateMerge[];
  /** Between the gate's thresholds: not merged, listed for a person. */
  unsure: UnsurePair[];
}

function normalizedWords(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Keys under which two listings are one event without any judgment: the same
 * date and stated start time at the same street address, or from the same
 * host at the same named venue. Records without a stated start time or a
 * known place get no key; Jev decides those.
 */
function exactKeys(record: EventSourceRecord, today: string): string[] {
  if (
    record.startDate === null ||
    record.startDate < today ||
    /\b(?:archive|past|stale|inactive|closed)\b/i.test(record.status)
  ) {
    return [];
  }
  const timing = parseLocalEventTiming(record.dateOrCadence, record.startDate);
  if (timing?.startMinutes == null || isVenueUnknown(record.venue)) {
    return [];
  }
  const when = `${record.startDate}|${timing.startMinutes}`;
  const keys: string[] = [];
  const street = streetKey(record.venue);
  if (street) {
    keys.push(`${when}|street:${street}`);
  }
  const host = normalizedWords(record.host);
  const venue = normalizedWords(record.venue);
  if (host && venue && !/\b(?:online|virtual|zoom)\b/.test(venue)) {
    keys.push(`${when}|host:${host}|venue:${venue}`);
  }
  return keys;
}

export function exactDuplicatePairs(
  records: readonly EventSourceRecord[],
  today: string,
): { left: EventSourceRecord; right: EventSourceRecord }[] {
  const groups = new Map<string, EventSourceRecord[]>();
  for (const record of records) {
    for (const key of exactKeys(record, today)) {
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }
  }
  const seen = new Set<string>();
  const pairs: { left: EventSourceRecord; right: EventSourceRecord }[] = [];
  for (const group of groups.values()) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const left = group[i]!;
        const right = group[j]!;
        const pairKey = [left.id, right.id].sort().join("|");
        if (
          left.id === right.id ||
          (left.feedId ?? "curated") === (right.feedId ?? "curated") ||
          seen.has(pairKey)
        ) {
          continue;
        }
        seen.add(pairKey);
        pairs.push({ left, right });
      }
    }
  }
  return pairs;
}

export async function dedupeEvents(input: {
  records: readonly EventSourceRecord[];
  feeds: readonly EventFeed[];
  curatedIds: ReadonlySet<string>;
  today: string;
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
}): Promise<{ records: EventSourceRecord[]; report: DedupeReport }> {
  const report: DedupeReport = {
    candidatePairs: 0,
    pending: 0,
    judgedDifferent: 0,
    merges: [],
    unsure: [],
  };
  const authority = eventAuthority(input.feeds);
  const byId = new Map(input.records.map((record) => [record.id, record]));
  const movedTo = new Map<string, string>();
  const root = (id: string): string => {
    let current = id;
    while (movedTo.has(current) && movedTo.get(current) !== current) {
      current = movedTo.get(current)!;
    }
    return current;
  };
  const merge = (
    left: EventSourceRecord,
    right: EventSourceRecord,
    decision: Pick<DuplicateMerge, "score" | "probability" | "basis">,
  ) => {
    const leftRoot = byId.get(root(left.id));
    const rightRoot = byId.get(root(right.id));
    if (!leftRoot || !rightRoot || leftRoot.id === rightRoot.id) {
      return;
    }
    const leftWins = authority(leftRoot) >= authority(rightRoot);
    const winner = leftWins ? leftRoot : rightRoot;
    const loser = leftWins ? rightRoot : leftRoot;
    // A loser that is, or already carries, a curated row lends its id, so the
    // public address stays stable.
    const overlaid =
      (loser.feedId === null || input.curatedIds.has(loser.id)) &&
      !input.curatedIds.has(winner.id)
        ? overlay(winner, loser)
        : winner;
    // A winner whose source states no description takes the loser's.
    const kept: EventSourceRecord =
      overlaid.description || !loser.description
        ? overlaid
        : { ...overlaid, description: loser.description };
    byId.delete(winner.id);
    byId.delete(loser.id);
    byId.set(kept.id, kept);
    movedTo.set(winner.id, kept.id);
    movedTo.set(loser.id, kept.id);
    report.merges.push({
      winner: { id: winner.id, feedId: winner.feedId },
      loser: { id: loser.id, feedId: loser.feedId },
      publishedAs: kept.id,
      ...decision,
    });
  };

  for (const pair of exactDuplicatePairs(input.records, input.today)) {
    merge(pair.left, pair.right, {
      score: 1,
      probability: 1,
      basis: "same-time-and-place",
    });
  }

  const pairs = eventCandidatePairs(input.records, input.today).filter(
    (pair) => root(pair.left.id) !== root(pair.right.id),
  );
  report.candidatePairs = pairs.length;
  const answers = await mapLimited(pairs, 6, (pair) =>
    decide(sameEventRequest(pair.left, pair.right), {
      run: input.run,
      cache: input.cache,
      stats: input.stats,
    }),
  );

  pairs.forEach((pair, index) => {
    const answer = answers[index];
    if (!answer) {
      report.pending += 1;
      return;
    }
    const probability = NoulAnswerSchema.parse(answer.same).noul;
    const score = Math.round(pair.score * 100) / 100;
    const outcome = gate(probability, DUPLICATE_GATE);
    if (outcome === "reject") {
      report.judgedDifferent += 1;
      return;
    }
    if (outcome === "unsure") {
      report.unsure.push({
        left: pair.left.id,
        right: pair.right.id,
        score,
        probability,
      });
      return;
    }
    merge(pair.left, pair.right, { score, probability, basis: "jev" });
  });

  const seen = new Set<string>();
  const records: EventSourceRecord[] = [];
  for (const record of input.records) {
    const current = byId.get(root(record.id));
    if (current && !seen.has(current.id)) {
      seen.add(current.id);
      records.push(current);
    }
  }
  return { records, report };
}
