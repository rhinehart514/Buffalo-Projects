import { parseLocalEventTiming } from "./eventTiming";
import type { EventFeed } from "./feeds";
import { overlay } from "./merge";
import type { EventSourceRecord } from "./schema";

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
      tokenSet(`${record.name} ${record.venue}`, EVENT_STOPWORDS),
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
    venue: record.venue || "(not stated)",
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
 * listed first in EVENT_FEEDS. A curated loser still lends its id, host,
 * family, type, audience, and image, exactly as a URL match does.
 */
export function eventAuthority(
  feeds: readonly EventFeed[],
): (record: EventSourceRecord) => number {
  return (record) => {
    const index = feeds.findIndex((feed) => feed.id === record.feedId);
    if (index === -1) {
      return 0;
    }
    return (feeds[index]!.format === "page" ? 1_000 : 2_000) - index;
  };
}

export interface DuplicateMerge {
  winner: { id: string; feedId: string | null };
  loser: { id: string; feedId: string | null };
  /** The winner's id, or the curated loser's id when a curated row lent it. */
  publishedAs: string;
  score: number;
  probability: number;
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

export async function dedupeEvents(input: {
  records: readonly EventSourceRecord[];
  feeds: readonly EventFeed[];
  curatedIds: ReadonlySet<string>;
  today: string;
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
}): Promise<{ records: EventSourceRecord[]; report: DedupeReport }> {
  const pairs = eventCandidatePairs(input.records, input.today);
  const answers = await mapLimited(pairs, 6, (pair) =>
    decide(sameEventRequest(pair.left, pair.right), {
      run: input.run,
      cache: input.cache,
      stats: input.stats,
    }),
  );

  const report: DedupeReport = {
    candidatePairs: pairs.length,
    pending: 0,
    judgedDifferent: 0,
    merges: [],
    unsure: [],
  };
  const authority = eventAuthority(input.feeds);
  const byId = new Map(input.records.map((record) => [record.id, record]));
  // Loser (or renamed winner) id -> the id it now lives under.
  const movedTo = new Map<string, string>();
  const root = (id: string): string => {
    let current = id;
    while (movedTo.has(current) && movedTo.get(current) !== current) {
      current = movedTo.get(current)!;
    }
    return current;
  };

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
    const leftRoot = byId.get(root(pair.left.id));
    const rightRoot = byId.get(root(pair.right.id));
    if (!leftRoot || !rightRoot || leftRoot.id === rightRoot.id) {
      return;
    }
    const leftWins = authority(leftRoot) >= authority(rightRoot);
    const winner = leftWins ? leftRoot : rightRoot;
    const loser = leftWins ? rightRoot : leftRoot;
    const kept =
      loser.feedId === null && !input.curatedIds.has(winner.id)
        ? overlay(winner, loser)
        : winner;
    byId.delete(winner.id);
    byId.delete(loser.id);
    byId.set(kept.id, kept);
    movedTo.set(winner.id, kept.id);
    movedTo.set(loser.id, kept.id);
    report.merges.push({
      winner: { id: winner.id, feedId: winner.feedId },
      loser: { id: loser.id, feedId: loser.feedId },
      publishedAs: kept.id,
      score,
      probability,
    });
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
