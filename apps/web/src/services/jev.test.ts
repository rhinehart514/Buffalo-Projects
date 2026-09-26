import type { CachedJsonValue } from "./groundedExtraction";
import { z } from "zod";
import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it, vi } from "vitest";

import {
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  emptyJevStats,
  gate,
  jevCacheKey,
  mapLimited,
  noul,
  rateLimited,
  type JevRunner,
} from "./jev";

const LABELS = ["startups", "making", "none"] as const;

describe("jev decisions", () => {
  it("builds choice criteria from exactly a zod enum's labels", () => {
    const question = choiceFromEnum("Which fits?", LABELS, {
      startups: "Founders",
      making: "Fabrication",
      none: "Neither",
    });
    expect(question).toEqual({
      type: "choice",
      instructions: "Which fits?",
      criteria: {
        startups: "Founders",
        making: "Fabrication",
        none: "Neither",
      },
    });
  });

  it("rejects a choice answer outside the enum", () => {
    const schema = choiceAnswerSchema(LABELS);
    expect(
      schema.safeParse({
        type: "choice",
        choice: "making",
        confidence: 0.9,
        probabilities: { startups: 0.05, making: 0.9, none: 0.05 },
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        type: "choice",
        choice: "technology",
        confidence: 0.9,
        probabilities: {},
      }).success,
    ).toBe(false);
  });

  it("sends the middle band to a slower path instead of publishing it", () => {
    const thresholds = { accept: 0.85, reject: 0.2 };
    expect(gate(0.9, thresholds)).toBe("accept");
    expect(gate(0.5, thresholds)).toBe("unsure");
    expect(gate(0.1, thresholds)).toBe("reject");
  });

  it("asks once per distinct request and reuses the cached answer", async () => {
    const store = new Map<string, CachedJsonValue>();
    const cache = {
      read: async (key: string) => store.get(key),
      write: async <T>(key: string, value: T) => {
        store.set(key, z.json().parse(value));
      },
    };
    // SAFETY: This test sends only noul questions and returns one noul answer per key.
    const run = vi.fn(async (request: SystemOneRequest<Questions>) => ({
      model: "jev-test",
      usage: { input_tokens: 10, output_tokens: 2 },
      answers: Object.fromEntries(
        Object.keys(request.questions).map((name) => [
          name,
          { type: "noul", noul: 0.9 },
        ]),
      ),
    })) as JevRunner;
    const request = {
      state: "Founder pitch night",
      questions: { relevant: noul("Useful to founders") },
    };
    const stats = emptyJevStats();

    const first = await decide(request, { run, cache, stats });
    const second = await decide(request, { run: null, cache, stats });

    expect(run).toHaveBeenCalledTimes(1);
    expect(first?.relevant.noul).toBe(0.9);
    expect(second).toEqual(first);
    expect(stats).toEqual({
      calls: 1,
      cacheHits: 1,
      inputTokens: 10,
      outputTokens: 2,
    });
    expect(jevCacheKey(request)).not.toBe(
      jevCacheKey({ ...request, state: "Founder pitch night!" }),
    );
  });

  it("returns null without a runner or a cached answer", async () => {
    expect(
      await decide({ state: "x", questions: { q: noul("?") } }, { run: null }),
    ).toBeNull();
  });

  it("spaces calls to stay under a per-minute limit", async () => {
    const waits: number[] = [];
    // SAFETY: This timing-only fixture does not read answers and returns the SDK envelope.
    const run = vi.fn(async () => ({
      model: "jev-test",
      usage: { input_tokens: 0, output_tokens: 0 },
      answers: {},
    })) as JevRunner;
    const limited = rateLimited(run, 1_200, async (ms) => {
      waits.push(ms);
    });
    const request = { state: "x", questions: { q: noul("?") } };
    await Promise.all([limited(request), limited(request), limited(request)]);
    expect(run).toHaveBeenCalledTimes(3);
    // 1,200 a minute is one every 50ms: the second waits ~50, the third ~100.
    expect(waits).toHaveLength(2);
    expect(waits[0]).toBeGreaterThan(40);
    expect(waits[1]).toBeGreaterThan(90);
  });

  it("bounds concurrency", async () => {
    let inFlight = 0;
    let peak = 0;
    await mapLimited([1, 2, 3, 4, 5, 6], 2, async (value) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      inFlight -= 1;
      return value;
    });
    expect(peak).toBe(2);
  });
});
