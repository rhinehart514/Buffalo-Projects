import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type {
  CachedJsonValue,
  ExtractionCache,
} from "@/services/groundedExtraction";
import { emptyJevStats } from "@/services/jev";
import { choiceAnswer, fakeJev, noulAnswer, scoreAnswer } from "@/test/fakeJev";

import { EVENT_FEEDS } from "./feeds";
import { parseIcsFeed } from "./ics";
import { mergeEventRecords } from "./merge";
import {
  classifiedFeedOutcome,
  classifyFeedRelevance,
  RELEVANCE_CHOICES,
  RELEVANCE_GATE,
  relevanceDecision,
} from "./relevance";
import { RELEVANCE_CATEGORIES } from "./schema";

const NOW = new Date("2026-09-25T12:00:00Z");
const feed = EVENT_FEEDS.find((candidate) => candidate.id === "ub-calendar")!;
const parsed = parseIcsFeed(
  readFileSync(
    resolve(process.cwd(), "src/events/__fixtures__/ub-calendar.ics"),
    "utf8",
  ),
  feed,
  NOW,
);

function memoryCache(): ExtractionCache {
  const store = new Map<string, CachedJsonValue>();
  return {
    read: async (key) => store.get(key),
    write: async (key, value) => {
      store.set(key, z.json().parse(value));
    },
  };
}

type Choice = (typeof RELEVANCE_CHOICES)[number];

/** Jev's answers by title; anything else reads as clearly not relevant. */
const ANSWERS = new Map<
  string,
  [relevant: number, category: Choice, fit: number]
>([
  ["AI Hackathon", [0.95, "technology", 2.8]],
  ["SEAS DREAM Lab — Laser Cut Your Own Coaster!", [0.9, "making", 2.4]],
  ["Innovate &  Caffeinate", [0.6, "startups", 2.1]],
  // Relevant, but Jev files it under none: held for review, not published.
  ["OpXpo | Meet-up: AI, Software, Digital Systems", [0.8, "none", 1.9]],
]);

function listingTitle(state: SystemOneRequest<Questions>["state"]): string {
  const { listing } = z.object({ listing: z.string() }).parse(state);
  return listing.split("\n")[0]!.trim();
}

/** The listing sentence Jev picks as the reason, by title; none otherwise. */
const QUOTES = new Map([
  ["AI Hackathon", "AI for Good Challenge is a three-day hackathon"],
]);

function relevanceJev() {
  return fakeJev((request) => {
    if ("quote" in request.questions) {
      const { criteria } = z
        .object({ criteria: z.record(z.string(), z.string()) })
        .parse(request.questions["quote"]);
      const wanted = QUOTES.get(listingTitle(request.state));
      const chosen =
        Object.entries(criteria).find(
          ([label, text]) =>
            label !== "none" && wanted && text.includes(wanted),
        )?.[0] ?? "none";
      return { quote: choiceAnswer(Object.keys(criteria), chosen) };
    }
    const [relevant, category, fit] = ANSWERS.get(
      listingTitle(request.state),
    ) ?? [0.05, "none", 0.2];
    return {
      category: choiceAnswer(RELEVANCE_CHOICES, category),
      relevant: noulAnswer(relevant),
      builderFit: scoreAnswer(fit),
    };
  });
}

describe("relevance decisions", () => {
  it("publishes accepted events, holds the unsure band, and drops rejects", async () => {
    const jev = relevanceJev();
    const stats = emptyJevStats();
    const { result, pending, awaitingReview } = await classifyFeedRelevance({
      result: parsed,
      feed,
      run: jev.run,
      cache: memoryCache(),
      stats,
    });

    expect(pending).toBe(0);
    expect(result.records.map((record) => record.name)).toEqual([
      "AI Hackathon",
      "SEAS DREAM Lab — Laser Cut Your Own Coaster!",
    ]);
    expect(result.records[0]).toMatchObject({
      builderFit: 2.8,
      relevance: {
        category: "technology",
        probability: 0.95,
        quote: expect.stringContaining("AI for Good Challenge"),
      },
    });
    expect(awaitingReview).toEqual([
      { name: "Innovate &  Caffeinate", probability: 0.6 },
      {
        name: "OpXpo | Meet-up: AI, Software, Digital Systems",
        probability: 0.8,
      },
    ]);
    expect(result.awaitingReviewCount).toBe(2);
    expect(result.notRelevantCount).toBe(parsed.records.length - 4);
    // Jev sees the calendar and the listing's own words, nothing else.
    const [request] = vi.mocked(jev.calls).mock.calls[0]!;
    expect(
      Object.keys(z.record(z.string(), z.json()).parse(request.state)),
    ).toEqual(["calendar", "listing"]);
    expect(stats.calls).toBe(parsed.records.length);
  });

  it("quotes a sentence Jev picks from the listing, and never lets it change the decision", async () => {
    const quoteStats = emptyJevStats();
    const jev = relevanceJev();
    const { result } = await classifyFeedRelevance({
      result: parsed,
      feed,
      run: jev.run,
      cache: memoryCache(),
      quoteStats,
    });

    // One pick per accepted event; the DREAM Lab pick is "none".
    expect(quoteStats.calls).toBe(2);
    expect(
      result.records.map((record) => [record.name, record.relevance?.quote]),
    ).toEqual([
      [
        "AI Hackathon",
        "The AI for Good Challenge is a three-day hackathon hosted by UB’s Startup and Innovation Collaboratory in partnership with TechBuffalo and other campus leaders, empowering students to develop AI-driven solutions to pressing societal issues.",
      ],
      ["SEAS DREAM Lab — Laser Cut Your Own Coaster!", null],
    ]);
    // The options are the listing's own sentences, so a quote is always real.
    const quoteRequest = jev.calls.mock.calls
      .map(([request]) => request)
      .find((request) => "quote" in request.questions)!;
    const { listing } = z
      .object({ listing: z.string() })
      .parse(quoteRequest.state);
    const { criteria } = z
      .object({ criteria: z.record(z.string(), z.string()) })
      .parse(quoteRequest.questions["quote"]);
    for (const [label, text] of Object.entries(criteria)) {
      if (label !== "none") {
        expect(listing).toContain(text);
      }
    }
  });

  it("never asks Jev twice about an unchanged listing", async () => {
    const cache = memoryCache();
    const jev = relevanceJev();
    const first = await classifyFeedRelevance({
      result: parsed,
      feed,
      run: jev.run,
      cache,
    });
    const stats = emptyJevStats();
    const second = await classifyFeedRelevance({
      result: parsed,
      feed,
      run: null,
      cache,
      stats,
    });

    // One decision per listing, plus a quote pick per accepted event.
    expect(jev.calls).toHaveBeenCalledTimes(parsed.records.length + 2);
    expect(stats).toMatchObject({ calls: 0, cacheHits: parsed.records.length });
    expect(second.result.records).toEqual(first.result.records);
  });

  it("reports every event as pending instead of guessing when Jev is unavailable", async () => {
    const { result, pending } = await classifyFeedRelevance({
      result: parsed,
      feed,
      run: null,
      cache: memoryCache(),
    });

    expect(pending).toBe(parsed.records.length);
    expect(result.records).toEqual([]);
  });

  it("keeps the feed's previous records when Jev is unavailable", async () => {
    const classified = await classifyFeedRelevance({
      result: parsed,
      feed,
      run: null,
    });
    const previous = { ...parsed.records[2]!, feedId: feed.id };
    const { records, runs } = mergeEventRecords({
      curated: [],
      attempts: [
        {
          feed,
          attemptedAt: NOW.toISOString(),
          outcome: classifiedFeedOutcome(parsed.records.length, classified),
        },
      ],
      previous: [previous],
    });

    expect(records).toEqual([previous]);
    expect(runs[0]).toMatchObject({
      status: "retained",
      observed: parsed.records.length,
      awaitingClassification: parsed.records.length,
    });
  });

  it("rejects an answer outside the category enum", () => {
    expect(() =>
      relevanceDecision({
        category: {
          type: "choice",
          choice: "wellness",
          confidence: 1,
          probabilities: {},
        },
        relevant: noulAnswer(0.99),
        builderFit: scoreAnswer(3),
      }),
    ).toThrow();
  });
});

const LabeledSchema = z.object({
  events: z.array(
    z.object({
      name: z.string(),
      stratum: z.string(),
      label: z.object({
        relevant: z.boolean(),
        category: z.enum(RELEVANCE_CATEGORIES).nullable(),
      }),
      jev: z.unknown(),
    }),
  ),
});

const labeled = LabeledSchema.parse(
  JSON.parse(
    readFileSync(
      resolve(process.cwd(), "src/events/__fixtures__/relevance-labels.json"),
      "utf8",
    ),
  ),
).events.map((event) => ({ ...event, decision: relevanceDecision(event.jev) }));

describe("RELEVANCE_GATE on the hand-labeled live sample", () => {
  const random = labeled.filter((event) => event.stratum.startsWith("random"));

  it("was calibrated on at least 60 randomly drawn live events", () => {
    expect(random.length).toBeGreaterThanOrEqual(60);
  });

  it("publishes with precision >= 0.9 and recall >= 0.75", () => {
    const published = random.filter(
      (event) => event.decision.outcome === "accept",
    );
    const truePositives = published.filter((event) => event.label.relevant);
    const positives = random.filter((event) => event.label.relevant);

    expect(truePositives.length / published.length).toBeGreaterThanOrEqual(0.9);
    expect(truePositives.length / positives.length).toBeGreaterThanOrEqual(
      0.75,
    );
  });

  it("never drops a labeled builder event outright; misses go to review", () => {
    const lost = labeled.filter(
      (event) => event.label.relevant && event.decision.outcome === "reject",
    );
    expect(lost).toEqual([]);
    expect(RELEVANCE_GATE.relevant.reject).toBeLessThan(
      Math.min(
        ...labeled
          .filter((event) => event.label.relevant)
          .map((event) => event.decision.probability),
      ),
    );
  });

  it("recovers builder events the old keyword pre-filter dropped", () => {
    const recovered = labeled.filter(
      (event) =>
        event.stratum.startsWith("pre-filter dropped") &&
        event.label.relevant &&
        event.decision.outcome === "accept",
    );
    expect(recovered.map((event) => event.name).sort()).toEqual([
      "Engaging Industry: NDAs and MCTAs",
      "OpXpo | Ask Me Anything: BioTech",
      "OpXpo | Demo @ the Dreamlab",
      "OpXpo | Meet-up: Healthcare, Biotech + Advanced Materials",
      "OpXpo | Meet-up: Infrastructure, Energy + Sustainability",
    ]);
  });
});
