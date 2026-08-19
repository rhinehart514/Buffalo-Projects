import { afterEach, describe, expect, it, vi } from "vitest";

import {
  interpretPublicSearchQuery,
  rawPublicSearchIntentSchema,
} from "./publicSearchAi";

describe("public search OpenAI interpretation", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("requires the complete source-bounded structured intent", () => {
    expect(
      rawPublicSearchIntentSchema.safeParse({
        summary: "Entry-level remote software work",
        terms: ["software"],
        roleTerms: ["software engineer"],
        locations: [],
        sectors: ["technology"],
        workModes: ["remote"],
        employmentTypes: ["full_time"],
        excludedTerms: ["senior"],
        minimumAnnualPay: null,
        entryLevel: true,
        beginnerFriendly: false,
        goal: "find",
        requestedLayers: ["job"],
      }).success,
    ).toBe(true);
    expect(
      rawPublicSearchIntentSchema.safeParse({ goal: "find" }).success,
    ).toBe(false);
  });

  it("falls back locally when OpenAI is not configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");

    const result = await interpretPublicSearchQuery("AI events");

    expect(result.mode).toBe("local");
    expect(result.intent.requestedLayers).toEqual(["event"]);
  });
});
