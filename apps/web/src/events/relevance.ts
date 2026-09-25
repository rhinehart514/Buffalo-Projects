import { z } from "zod";

import { builderFitQuestion } from "./builderFit";
import type { EventFeed } from "./feeds";
import type { FeedParseResult } from "./ics";
import type { FeedAttempt } from "./merge";
import { RELEVANCE_CATEGORIES, type EventRelevance } from "./schema";

import {
  batchedVerdicts,
  isQuoted,
  normalizeForQuote,
  type BatchStats,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import {
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  gate,
  mapLimited,
  noul,
  NoulAnswerSchema,
  ScoreAnswerSchema,
  type ConfidenceGate,
  type GateOutcome,
  type JevRunner,
  type JevStats,
} from "@/services/jev";
import type { createStructuredResponse } from "@/services/openaiClient";

/** The category question's options: every record category, or none of them. */
export const RELEVANCE_CHOICES = [...RELEVANCE_CATEGORIES, "none"] as const;

export const RELEVANCE_QUESTIONS = {
  category: choiceFromEnum(
    "Which kind of event is `listing`?",
    RELEVANCE_CHOICES,
    {
      startups:
        "Founders and startups: entrepreneurship, pitch competitions, venture funding, commercializing research.",
      "small-business":
        "Starting or running a small business: business legal help, finance, marketing, buying or growing a business.",
      technology:
        "Building or using technology professionally: software, coding, data, AI, cybersecurity, engineering, hackathons.",
      making:
        "Making and fabrication: makerspaces, 3D printing, laser cutting, robotics, electronics, hands-on design.",
      careers:
        "Careers in business, technology, or making: job fairs, resume and interview help, professional networking.",
      none: "None of these: recreation, fitness, worship, performances, lectures on other subjects, health or social services, children's programs, basic consumer computer help.",
    },
  ),
  relevant: noul(
    "Does `listing` describe an event that helps someone start or run a business, build or use technology professionally, make or fabricate things, or build a career in those fields?",
    {
      true: "The event itself teaches, connects, funds, or hires people for business, technology, or making work.",
      false:
        "Recreation, fitness, worship, performances, lectures on unrelated subjects, health or social services, children's programs, one-on-one consumer tech help, or a cancelled event.",
    },
  ),
  builderFit: builderFitQuestion,
};

const RelevanceAnswersSchema = z.object({
  category: choiceAnswerSchema(RELEVANCE_CHOICES),
  relevant: NoulAnswerSchema,
  builderFit: ScoreAnswerSchema,
});

/**
 * The reviewed thresholds on Jev's `relevant` probability, calibrated on the
 * hand-labeled live sample in __fixtures__/relevance-labels.json. Between
 * `reject` and `accept` an event is held for review, never published.
 */
export const RELEVANCE_GATE = {
  relevant: { accept: 0.75, reject: 0.4 },
} as const satisfies { relevant: ConfidenceGate };

export interface RelevanceDecision {
  outcome: GateOutcome;
  /** Jev's category; "none" never publishes. */
  category: (typeof RELEVANCE_CHOICES)[number];
  probability: number;
  builderFit: number;
}

/** Code decides from Jev's probabilities; answers are parsed, not trusted. */
export function relevanceDecision(
  answers: unknown,
  thresholds: ConfidenceGate = RELEVANCE_GATE.relevant,
): RelevanceDecision {
  const parsed = RelevanceAnswersSchema.parse(answers);
  const probability = parsed.relevant.noul;
  const outcome = gate(probability, thresholds);
  return {
    // A relevant verdict without a category cannot be published as one.
    outcome:
      outcome === "accept" && parsed.category.choice === "none"
        ? "unsure"
        : outcome,
    category: parsed.category.choice,
    probability,
    builderFit: parsed.builderFit.score,
  };
}

/** One event, as Jev sees it: the calendar it came from and its own words. */
export function relevanceRequest(calendar: string, listing: string) {
  return { state: { calendar, listing }, questions: RELEVANCE_QUESTIONS };
}

const QuoteVerdictSchema = z.object({
  id: z.string(),
  quote: z
    .string()
    .nullable()
    .describe(
      "Exact words copied from THIS item's text that show why it fits its category; null when none do",
    ),
});

const QUOTE_INSTRUCTIONS = `Each ITEM is one event already judged relevant to Buffalo builders, with the category it was filed under. Return exactly one verdict per ITEM, echoing its id.
- quote: an exact, contiguous copy of the words in THAT ITEM's own listing that show why it fits the category. Never quote another item. Null when no words do.`;

/** A quote shorter than this proves nothing ("the", "AI"). */
const MIN_QUOTE_LENGTH = 8;

/** Only a quote found in this event's own listing is kept. */
export function verifiedQuote(
  quote: string | null,
  listingText: string,
): string | null {
  const trimmed = quote?.trim() ?? "";
  return normalizeForQuote(trimmed).length >= MIN_QUOTE_LENGTH &&
    isQuoted(trimmed, listingText)
    ? trimmed
    : null;
}

export interface AwaitingReview {
  name: string;
  probability: number;
}

export interface RelevanceOutcome {
  result: FeedParseResult;
  /** Events with no decision yet; without Jev the feed must not publish. */
  pending: number;
  awaitingReview: AwaitingReview[];
  quoteStats: BatchStats;
}

/**
 * Filters a broad feed down to relevant events: one cached Jev decision per
 * event, gated by RELEVANCE_GATE. With an OpenAI model, accepted events also
 * get a reason quote that code checks against the listing; Jev's decision
 * stands either way.
 */
export async function classifyFeedRelevance(input: {
  result: FeedParseResult;
  feed: Pick<EventFeed, "organization">;
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
  create: typeof createStructuredResponse | null;
  concurrency?: number;
}): Promise<RelevanceOutcome> {
  const { result } = input;
  const textFor = (id: string, name: string) =>
    result.listingText.get(id) ?? name;
  const decisions = await mapLimited(
    result.records,
    input.concurrency ?? 6,
    async (record) => {
      const answers = await decide(
        relevanceRequest(
          input.feed.organization,
          textFor(record.id, record.name),
        ),
        { run: input.run, cache: input.cache, stats: input.stats },
      );
      return answers === null ? null : relevanceDecision(answers);
    },
  );

  const accepted: Array<{
    record: FeedParseResult["records"][number];
    decision: RelevanceDecision & { category: EventRelevance["category"] };
  }> = [];
  const awaitingReview: AwaitingReview[] = [];
  let pending = 0;
  let notRelevant = 0;
  result.records.forEach((record, index) => {
    const decision = decisions[index] ?? null;
    if (decision === null) {
      pending += 1;
    } else if (decision.outcome === "reject") {
      notRelevant += 1;
    } else if (decision.outcome === "unsure" || decision.category === "none") {
      awaitingReview.push({
        name: record.name,
        probability: decision.probability,
      });
    } else {
      accepted.push({
        record,
        decision: { ...decision, category: decision.category },
      });
    }
  });

  const { verdicts, stats: quoteStats } = await batchedVerdicts({
    items: accepted.map(({ record, decision }) => ({
      id: record.id,
      text: `category: ${decision.category}\n${textFor(record.id, record.name)}`,
    })),
    verdict: QuoteVerdictSchema,
    schemaName: "event_relevance_quote_v1",
    instructions: QUOTE_INSTRUCTIONS,
    batchSize: 40,
    cache: input.cache,
    create: input.create,
  });

  return {
    result: {
      ...result,
      records: accepted.map(({ record, decision }) => ({
        ...record,
        builderFit: decision.builderFit,
        relevance: {
          category: decision.category,
          probability: decision.probability,
          quote: verifiedQuote(
            verdicts.get(record.id)?.quote ?? null,
            textFor(record.id, record.name),
          ),
        },
      })),
      notRelevantCount: notRelevant,
      awaitingReviewCount: awaitingReview.length,
    },
    pending,
    awaitingReview,
    quoteStats,
  };
}

/**
 * A classified feed publishes only when every event has a decision. Otherwise
 * publishing the cached subset would silently drop the rest, so the feed is
 * skipped and keeps its previous records until Jev is available.
 */
export function classifiedFeedOutcome(
  observed: number,
  classified: RelevanceOutcome,
): FeedAttempt["outcome"] {
  if (classified.pending > 0) {
    return {
      ok: false,
      skipped: true,
      error: `TYPESAFE_API_KEY is not set; ${classified.pending} events await a relevance decision`,
      seen: { observed, pending: classified.pending },
    };
  }
  return { ok: true, result: classified.result };
}
