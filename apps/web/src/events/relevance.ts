import { z } from "zod";

import type { FeedParseResult } from "./ics";
import { RELEVANCE_CATEGORIES, type EventRelevance } from "./schema";

import {
  batchedVerdicts,
  isQuoted,
  normalizeForQuote,
  type BatchStats,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import type { createStructuredResponse } from "@/services/openaiClient";

/**
 * Titles that are never builder events, whatever else the listing says:
 * campus recreation, fitness classes, worship, defenses, children's programs,
 * one-on-one help desks, and cancellations.
 */
const NOISE_TITLE =
  /^rec:|\b(?:cancell?ed|postponed|rescheduled|dissertation|defen[cs]e|storytime|lapsit|worship|prayer|yoga|pilates|zumba|spinning|swim|fitness|workout|basketball|volleyball|pickleball|tennis|soccer|hockey|football|lacrosse|softball|baseball|computer coach|walk-up tech help|book a tech(?:nology)? trainer|technology trainer appointments?|farmers market)\b/i;

/** A listing must say at least one of these before a model sees it. */
const SIGNAL =
  /\b(?:entrepreneur\w*|start-?ups?|founders?|small business\w*|business(?:es)?|commerciali[sz]\w*|innovat\w*|pitch\w*|ventures?|invest\w*|funding|grants?|patents?|intellectual property|tech\w*|software|coding|code|programming|developers?|hackathons?|data|artificial intelligence|a\.i\.|ai|machine learning|cyber\w*|robot\w*|makers?|makerspace|3d print\w*|fabricat\w*|engineer\w*|design\w*|products?|careers?|job fairs?|jobs?|hiring|networking|marketing|finances?|financial|resumes?|linkedin|excel|workshops?)\b/i;

export type PrefilterOutcome = "noise" | "no-signal" | "candidate";

/** Cheap and deterministic, so the model only reads plausible events. */
export function prefilterListing(
  title: string,
  text: string,
): PrefilterOutcome {
  if (NOISE_TITLE.test(title)) {
    return "noise";
  }
  return SIGNAL.test(text) ? "candidate" : "no-signal";
}

export const RelevanceVerdictSchema = z.object({
  id: z.string(),
  relevant: z.boolean(),
  category: z.enum(RELEVANCE_CATEGORIES).nullable(),
  reasonQuote: z
    .string()
    .nullable()
    .describe(
      "Exact words copied from THIS item's text that show why it is relevant; null when not relevant",
    ),
});

export type RelevanceVerdict = z.infer<typeof RelevanceVerdictSchema>;

export const RELEVANCE_INSTRUCTIONS = `You screen events from broad community calendars (a university, a public library, a legal aid office) for a directory that serves Buffalo, NY builders: founders and startups, small business owners, people who build software and technology, makers and fabricators, and people building careers in those fields.
Each ITEM is one event: its title, then any categories and description. Return exactly one verdict per ITEM, echoing its id.
- relevant: true only when the event itself helps someone start or run a business, build or use technology professionally, make or fabricate things, or build a career in those fields. Recreation, fitness, worship, academic defenses and lectures on unrelated subjects, children's programs, arts performances, health services, and general legal or social services are not relevant.
- category: one of ${RELEVANCE_CATEGORIES.join(", ")} when relevant, otherwise null.
- reasonQuote: when relevant, an exact, contiguous copy of the words in THAT ITEM's own text that show why. Never quote another item. Null when not relevant.`;

/** A quote shorter than this proves nothing ("the", "AI"). */
const MIN_QUOTE_LENGTH = 8;

export type VerifiedVerdict =
  | { status: "relevant"; relevance: EventRelevance }
  | { status: "not-relevant" }
  | { status: "rejected"; reason: string };

/** Code, not the model, decides: the quote must come from this listing. */
export function verifyRelevance(
  verdict: RelevanceVerdict,
  listingText: string,
): VerifiedVerdict {
  if (!verdict.relevant) {
    return { status: "not-relevant" };
  }
  if (verdict.category === null) {
    return { status: "rejected", reason: "relevant without a category" };
  }
  const quote = verdict.reasonQuote?.trim() ?? "";
  if (normalizeForQuote(quote).length < MIN_QUOTE_LENGTH) {
    return {
      status: "rejected",
      reason: "reason quote is missing or too short",
    };
  }
  if (!isQuoted(quote, listingText)) {
    return {
      status: "rejected",
      reason: `reason quote "${quote}" is not in the listing`,
    };
  }
  return {
    status: "relevant",
    relevance: { category: verdict.category, quote },
  };
}

export interface RelevanceOutcome {
  result: FeedParseResult;
  /** Candidates with no verdict yet; with no model, the feed must not publish. */
  pending: number;
  stats: BatchStats;
}

/**
 * Filters a broad feed down to relevant events: keyword pre-filter, then one
 * batched, cached model verdict per remaining event, then the quote check.
 */
export async function classifyFeedRelevance(input: {
  result: FeedParseResult;
  cache?: ExtractionCache;
  create: typeof createStructuredResponse | null;
  batchSize?: number;
}): Promise<RelevanceOutcome> {
  const { result } = input;
  const textFor = (id: string, name: string) =>
    result.listingText.get(id) ?? name;
  const candidates = result.records.filter(
    (record) =>
      prefilterListing(record.name, textFor(record.id, record.name)) ===
      "candidate",
  );
  const { verdicts, pending, stats } = await batchedVerdicts({
    items: candidates.map((record) => ({
      id: record.id,
      text: textFor(record.id, record.name),
    })),
    verdict: RelevanceVerdictSchema,
    schemaName: "event_relevance_v1",
    instructions: RELEVANCE_INSTRUCTIONS,
    batchSize: input.batchSize ?? 40,
    cache: input.cache,
    create: input.create,
  });

  const filtered: FeedParseResult = {
    ...result,
    records: [],
    prefilteredCount: result.records.length - candidates.length,
    notRelevantCount: 0,
    rejected: [...result.rejected],
  };
  for (const record of candidates) {
    const verdict = verdicts.get(record.id);
    if (!verdict) {
      filtered.rejected.push(`${record.name}: no relevance verdict`);
      continue;
    }
    const checked = verifyRelevance(verdict, textFor(record.id, record.name));
    if (checked.status === "relevant") {
      filtered.records.push({ ...record, relevance: checked.relevance });
    } else if (checked.status === "not-relevant") {
      filtered.notRelevantCount += 1;
    } else {
      filtered.rejected.push(`${record.name}: ${checked.reason}`);
    }
  }
  return { result: filtered, pending: pending.length, stats };
}
