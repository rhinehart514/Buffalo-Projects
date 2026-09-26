import { z } from "zod";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import type {
  ExtractionCache,
  CachedJsonValue,
} from "@/services/groundedExtraction";
import type {
  createStructuredResponse,
  StructuredResponseOptions,
} from "@/services/openaiClient";

import { EVENT_FEEDS } from "./feeds";
import { parseIcsFeed } from "./ics";
import {
  classifyFeedRelevance,
  prefilterListing,
  type RelevanceVerdict,
} from "./relevance";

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

function verdict(
  id: string,
  relevant: boolean,
  category: RelevanceVerdict["category"] = null,
  reasonQuote: string | null = null,
): RelevanceVerdict {
  return { id, relevant, category, reasonQuote };
}

/** A plausible model answer: mostly right, partly invented. */
const answers: RelevanceVerdict[] = [
  verdict(
    "ai-hackathon-2026-10-03",
    true,
    "technology",
    "AI for Good Challenge is a three-day hackathon",
  ),
  verdict(
    "innovate-caffeinate-2026-10-06",
    true,
    "startups",
    "A weekly gathering for innovators and makers",
  ),
  verdict(
    "ub-alumni-webinar-buying-a-business-isn-t-just-for-the-wealt-2026-09-30",
    true,
    "small-business",
    "Buying a Business Isn’t Just For the Wealthy",
  ),
  verdict(
    "opxpo-summit-the-steam-job-internship-fair-pop-up-2026-09-28",
    true,
    "careers",
    "Summit the STEAM Job + Internship Fair",
  ),
  verdict(
    "foster-chemistry-colloquium-the-journey-of-leveraging-bioche-2026-09-25",
    false,
  ),
  // Invented reason: the fitness class never mentions startups.
  verdict("ignite-2026-09-26", true, "startups", "Ignite your startup with AI"),
  // A real quote, but from a different event in the same batch.
  verdict(
    "seas-dream-lab-laser-cut-your-own-coaster-2026-09-28",
    true,
    "making",
    "A weekly gathering for innovators and makers",
  ),
  // Relevant without saying why.
  verdict(
    "opxpo-meet-up-ai-software-digital-systems-2026-09-29",
    true,
    "technology",
    null,
  ),
  // An event that is not in the batch at all.
  verdict("founder-pitch-night-2026-10-01", true, "startups", "Pitch Night"),
];

function fakeModel() {
  return vi.fn(async <T>(options: StructuredResponseOptions<T>) => ({
    output: options.schema.parse({
      verdicts: answers.filter((answer) =>
        options.input.includes(`ITEM ${answer.id}\n`),
      ),
    }),
    usage: {
      inputTokens: 100,
      outputTokens: 10,
      totalTokens: 110,
      model: "gpt-5.6-luna" as const,
    },
  })) satisfies typeof createStructuredResponse;
}

describe("relevance pre-filter", () => {
  it("drops recreation and signal-free listings before any model call", () => {
    const outcomes = parsed.records.map((record) =>
      prefilterListing(record.name, parsed.listingText.get(record.id)!),
    );

    expect(outcomes.filter((outcome) => outcome === "noise")).toHaveLength(2);
    expect(outcomes.filter((outcome) => outcome === "no-signal")).toHaveLength(
      1,
    );
    expect(prefilterListing("REC: Swim", "business")).toBe("noise");
    expect(prefilterListing("Spams and Scams -- CANCELLED", "technology")).toBe(
      "noise",
    );
  });
});

describe("relevance classification", () => {
  it("publishes only verdicts whose reason is quoted from the event's own listing", async () => {
    const create = fakeModel();
    const { result, pending, stats } = await classifyFeedRelevance({
      result: parsed,
      cache: memoryCache(),
      create,
      batchSize: 3,
    });

    expect(pending).toBe(0);
    expect(stats.calls).toBe(3);
    expect(result.prefilteredCount).toBe(3);
    expect(result.notRelevantCount).toBe(1);
    expect(result.records.map((record) => record.name)).toEqual([
      "AI Hackathon",
      "Innovate &  Caffeinate",
      "UB Alumni Webinar: Buying a Business Isn't Just For the Wealthy, It Is What Makes You Wealthy",
      "OpXpo | Summit the STEAM Job + Internship Fair Pop-Up",
    ]);
    expect(result.records[0]?.relevance).toEqual({
      category: "technology",
      quote: "AI for Good Challenge is a three-day hackathon",
    });
    expect(result.rejected).toEqual([
      'Ignite: reason quote "Ignite your startup with AI" is not in the listing',
      'SEAS DREAM Lab — Laser Cut Your Own Coaster!: reason quote "A weekly gathering for innovators and makers" is not in the listing',
      "OpXpo | Meet-up: AI, Software, Digital Systems: reason quote is missing or too short",
    ]);
  });

  it("never sends an unchanged event to the model twice", async () => {
    const cache = memoryCache();
    const create = fakeModel();
    const first = await classifyFeedRelevance({
      result: parsed,
      cache,
      create,
      batchSize: 3,
    });
    // A different batch size regroups the events; the per-event cache holds.
    const second = await classifyFeedRelevance({
      result: parsed,
      cache,
      create,
      batchSize: 8,
    });

    expect(create).toHaveBeenCalledTimes(3);
    expect(second.stats).toMatchObject({ calls: 0, cacheHits: 8 });
    expect(second.result.records).toEqual(first.result.records);
  });

  it("reports pending events instead of guessing when no model is available", async () => {
    const { result, pending, stats } = await classifyFeedRelevance({
      result: parsed,
      cache: memoryCache(),
      create: null,
    });

    expect(pending).toBe(8);
    expect(stats.calls).toBe(0);
    expect(result.records).toEqual([]);
  });
});
