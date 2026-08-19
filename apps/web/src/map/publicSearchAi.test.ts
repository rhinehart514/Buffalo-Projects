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
        resolvedQuery: "entry-level remote software work",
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

  it("requires a standalone meaning for conversational follow-ups", () => {
    expect(
      rawPublicSearchIntentSchema.safeParse({
        summary: "Remote versions of the earlier search",
        terms: ["software"],
        roleTerms: ["software engineer"],
        locations: [],
        sectors: ["technology"],
        workModes: ["remote"],
        employmentTypes: ["full_time"],
        excludedTerms: [],
        minimumAnnualPay: null,
        entryLevel: true,
        beginnerFriendly: false,
        goal: "find",
        requestedLayers: ["job"],
      }).success,
    ).toBe(false);
  });

  it("falls back locally when OpenAI is not configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");

    const result = await interpretPublicSearchQuery("AI events");

    expect(result.mode).toBe("local");
    expect(result.intent.requestedLayers).toEqual(["event"]);
  });

  it("keeps the previous meaning in a local follow-up fallback", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("CODEX_AUTH_JSON_BASE64", "");

    const result = await interpretPublicSearchQuery(
      "what about remote ones?",
      "test",
      [
        {
          query: "entry-level software jobs",
          interpretation: "Entry-level software jobs",
        },
      ],
    );

    expect(result.mode).toBe("local");
    expect(result.intent.query).toBe("what about remote ones?");
    expect(result.intent.semanticQuery).toContain("Entry-level software jobs");
    expect(result.intent.workModes).toEqual(["remote"]);
    expect(result.intent.roleTerms).toContain("software");
  });
});
