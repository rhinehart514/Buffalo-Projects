import { z } from "zod";

import { builderFitQuestion } from "./builderFit";
import type { EventFeed } from "./feeds";
import type { FeedParseResult } from "./ics";
import type { FeedAttempt } from "./merge";
import {
  RELEVANCE_CATEGORIES,
  RELEVANCE_CATEGORY_LABELS,
  type EventRelevance,
} from "./schema";
import { pickSpan, spanChoice } from "./spanChoice";

import type { ExtractionCache } from "@/services/groundedExtraction";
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
  type JevAnswers,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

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
  answers: JevAnswers | null,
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

/** A sentence shorter than this proves nothing ("AI", "Free"). */
const MIN_QUOTE_LENGTH = 8;
const MAX_QUOTE_LENGTH = 300;
const MAX_QUOTE_CANDIDATES = 12;

/** The listing's lines and sentences: the only text a reason quote can be. */
export function quoteCandidates(listing: string): string[] {
  const spans = listing
    .split(/\n+|(?<=[.!?])\s+/)
    .map((span) => span.trim())
    .filter(
      (span) =>
        span.length >= MIN_QUOTE_LENGTH && span.length <= MAX_QUOTE_LENGTH,
    );
  return [...new Set(spans)].slice(0, MAX_QUOTE_CANDIDATES);
}

/** Jev picks the sentence that best shows why an accepted event fits. */
export function relevanceQuoteRequest(
  category: EventRelevance["category"],
  listing: string,
  candidates: readonly string[],
) {
  return {
    state: { listing },
    questions: {
      quote: spanChoice(
        `Which option best shows that \`listing\` is a ${RELEVANCE_CATEGORY_LABELS[category].toLowerCase()} event?`,
        candidates,
        "None of these shows it.",
      ),
    },
  };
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
}

/**
 * Filters a broad feed down to relevant events: one cached Jev decision per
 * event, gated by RELEVANCE_GATE. Each accepted event also gets a reason
 * quote: Jev picks one of the listing's own sentences, or none. Without Jev
 * and a cached pick the quote is null; the decision stands either way.
 */
export async function classifyFeedRelevance(input: {
  result: FeedParseResult;
  feed: Pick<EventFeed, "organization">;
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
  /** Counts the reason-quote picks separately from the decisions. */
  quoteStats?: JevStats;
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

  const quotes = await mapLimited(
    accepted,
    input.concurrency ?? 6,
    async ({ record, decision }) => {
      const listing = textFor(record.id, record.name);
      const candidates = quoteCandidates(listing);
      if (candidates.length === 0) {
        return null;
      }
      const answers = await decide(
        relevanceQuoteRequest(decision.category, listing, candidates),
        { run: input.run, cache: input.cache, stats: input.quoteStats },
      );
      const index = answers === null ? null : pickSpan(answers.quote);
      return index === null ? null : (candidates[index] ?? null);
    },
  );

  return {
    result: {
      ...result,
      records: accepted.map(({ record, decision }, index) => ({
        ...record,
        builderFit: decision.builderFit,
        relevance: {
          category: decision.category,
          probability: decision.probability,
          quote: quotes[index] ?? null,
        },
      })),
      notRelevantCount: notRelevant,
      awaitingReviewCount: awaitingReview.length,
    },
    pending,
    awaitingReview,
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
