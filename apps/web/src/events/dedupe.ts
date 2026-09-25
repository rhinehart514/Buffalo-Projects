import { z } from "zod";

import { parseLocalEventTiming } from "./eventTiming";
import type { EventFeed } from "./feeds";
import { overlay } from "./merge";
import type { EventSourceRecord } from "./schema";

import { candidatePairs, tokenSet } from "@/services/candidatePairs";
import {
  batchedVerdicts,
  isQuoted,
  normalizeForQuote,
  type BatchStats,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import type { createStructuredResponse } from "@/services/openaiClient";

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

export const DuplicateVerdictSchema = z.object({
  id: z.string(),
  same: z.boolean(),
  quoteA: z
    .string()
    .nullable()
    .describe("Exact words from A's name or venue that identify the event"),
  quoteB: z
    .string()
    .nullable()
    .describe("Exact words from B's name or venue that identify the event"),
});

export type DuplicateVerdict = z.infer<typeof DuplicateVerdictSchema>;

export const DUPLICATE_INSTRUCTIONS = `Each ITEM holds two event listings, A and B, taken from different sources for the same date.
Decide whether they describe the same real-world gathering: the same session, at the same place and time. Two events in the same series, two different sessions at one venue, or two events that merely share a topic are not the same.
Return exactly one verdict per ITEM, echoing its id.
- same: true only when you are confident.
- quoteA and quoteB: when same is true, exact, contiguous copies of words from A's name or venue and from B's name or venue that show they are one event. Null when same is false.`;

function identityText(record: EventSourceRecord): string {
  return `${record.name}\n${record.venue}`;
}

function listing(record: EventSourceRecord): string {
  return [
    `name: ${record.name}`,
    `when: ${record.dateOrCadence}`,
    `venue: ${record.venue || "(not stated)"}`,
    `host: ${record.host}`,
  ].join("\n");
}

const MIN_QUOTE_LENGTH = 4;

export type VerifiedDuplicate =
  | { status: "same"; quoteA: string; quoteB: string }
  | { status: "different" }
  | { status: "rejected"; reason: string };

/** Merge only when the judge says same AND both quotes come from their own record. */
export function verifyDuplicate(
  verdict: DuplicateVerdict,
  a: EventSourceRecord,
  b: EventSourceRecord,
): VerifiedDuplicate {
  if (!verdict.same) {
    return { status: "different" };
  }
  for (const [label, quote, record] of [
    ["A", verdict.quoteA, a],
    ["B", verdict.quoteB, b],
  ] as const) {
    if (!quote || normalizeForQuote(quote).length < MIN_QUOTE_LENGTH) {
      return { status: "rejected", reason: `quote${label} is missing` };
    }
    if (!isQuoted(quote, identityText(record))) {
      return {
        status: "rejected",
        reason: `quote${label} "${quote}" is not in ${record.id}'s name or venue`,
      };
    }
  }
  return { status: "same", quoteA: verdict.quoteA!, quoteB: verdict.quoteB! };
}

/**
 * Which record survives a merge. A structured feed (ics, Squarespace) states
 * its facts directly; a page source's facts were read by a model under quote
 * checks; a curated row is hand-typed and can go stale. Ties go to the feed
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
  keptQuote: string;
  droppedQuote: string;
}

export interface DedupeReport {
  candidatePairs: number;
  /** Pairs with no verdict because no model was available. */
  pending: number;
  judgedDifferent: number;
  merges: DuplicateMerge[];
  rejected: string[];
  stats: BatchStats;
}

export async function dedupeEvents(input: {
  records: readonly EventSourceRecord[];
  feeds: readonly EventFeed[];
  curatedIds: ReadonlySet<string>;
  today: string;
  cache?: ExtractionCache;
  create: typeof createStructuredResponse | null;
}): Promise<{ records: EventSourceRecord[]; report: DedupeReport }> {
  const pairs = eventCandidatePairs(input.records, input.today);
  const pairId = (index: number) => `pair-${index + 1}`;
  const { verdicts, pending, stats } = await batchedVerdicts({
    items: pairs.map((pair, index) => ({
      id: pairId(index),
      text: `A\n${listing(pair.left)}\n\nB\n${listing(pair.right)}`,
    })),
    verdict: DuplicateVerdictSchema,
    schemaName: "event_duplicate_v1",
    instructions: DUPLICATE_INSTRUCTIONS,
    batchSize: 20,
    cache: input.cache,
    create: input.create,
  });

  const report: DedupeReport = {
    candidatePairs: pairs.length,
    pending: pending.length,
    judgedDifferent: 0,
    merges: [],
    rejected: [],
    stats,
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
    const verdict = verdicts.get(pairId(index));
    if (!verdict) {
      return;
    }
    const checked = verifyDuplicate(verdict, pair.left, pair.right);
    if (checked.status === "different") {
      report.judgedDifferent += 1;
      return;
    }
    if (checked.status === "rejected") {
      report.rejected.push(
        `${pair.left.id} / ${pair.right.id}: ${checked.reason}`,
      );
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
      score: Math.round(pair.score * 100) / 100,
      keptQuote: leftWins ? checked.quoteA : checked.quoteB,
      droppedQuote: leftWins ? checked.quoteB : checked.quoteA,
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
