// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COACH AGENT TESTS
// Unit tests for Zod schemas and helper functions.
// Integration tests require Firebase emulator + Anthropic mock.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { describe, expect, it } from "vitest";

import {
  DriftOutputSchema,
  HallucinationCheckOutputSchema,
  PitchOutputSchema,
  TitleTagOutputSchema,
  WeeklySummaryOutputSchema,
} from "../types";

describe("WeeklySummaryOutputSchema", () => {
  it("parses valid output", () => {
    const valid = {
      shipped:
        "This week I deployed the new landing page with improved conversion tracking.",
      learned: "I learned that users prefer simpler onboarding flows.",
      next: "Next week I will A/B test two different pricing pages.",
      evidenceRefs: ["commit_abc123", "metric_revenue_april"],
      confidence: "high" as const,
      suggestedMetric: {
        label: "monthly_revenue",
        value: 847,
        unit: "usd" as const,
        source: "square",
      },
    };

    const result = WeeklySummaryOutputSchema.parse(valid);
    expect(result.shipped).toBe(valid.shipped);
    expect(result.confidence).toBe("high");
    expect(result.suggestedMetric?.value).toBe(847);
  });

  it("rejects output with too short shipped text", () => {
    const invalid = {
      shipped: "Hi",
      learned: "Learned something important this week about users.",
      next: "Going to ship more features next week.",
      evidenceRefs: [],
      confidence: "low" as const,
      suggestedMetric: null,
    };

    expect(() => WeeklySummaryOutputSchema.parse(invalid)).toThrow();
  });

  it("accepts null suggestedMetric", () => {
    const valid = {
      shipped:
        "This week I deployed the new landing page with conversion tracking.",
      learned: "I learned that users prefer simpler onboarding flows.",
      next: "Next week I will A/B test two different pricing pages.",
      evidenceRefs: [],
      confidence: "medium" as const,
      suggestedMetric: null,
    };

    const result = WeeklySummaryOutputSchema.parse(valid);
    expect(result.suggestedMetric).toBeNull();
  });
});

describe("PitchOutputSchema", () => {
  it("parses valid paragraph pitch", () => {
    const valid = {
      pitch:
        "I built a local bakery ordering app that processed $847 in orders this month. Customers can browse the menu, place orders, and pick up fresh bread. Three business owners have vouched for the quality.",
      citations: [
        { text: "$847 in orders", refId: "metric_revenue_april" },
        { text: "Three business owners", refId: "vouch_count" },
      ],
      hookLine:
        "I built a local bakery ordering app that processed $847 in orders this month.",
    };

    const result = PitchOutputSchema.parse(valid);
    expect(result.citations).toHaveLength(2);
    expect(result.hookLine.length).toBeLessThanOrEqual(150);
  });
});

describe("DriftOutputSchema", () => {
  it("parses green drift level", () => {
    const valid = {
      driftLevel: "green" as const,
      primaryReason:
        "Builder is shipping regularly with 2 milestones this week.",
      nudgeDraft: null,
    };

    const result = DriftOutputSchema.parse(valid);
    expect(result.driftLevel).toBe("green");
    expect(result.nudgeDraft).toBeNull();
  });

  it("parses yellow drift with nudge", () => {
    const valid = {
      driftLevel: "yellow" as const,
      primaryReason: "No milestones published in the past 5 days.",
      nudgeDraft:
        "Hey! It's been a few days since your last update. Even small wins count - what did you work on this week?",
    };

    const result = DriftOutputSchema.parse(valid);
    expect(result.driftLevel).toBe("yellow");
    expect(result.nudgeDraft).toBeTruthy();
  });
});

describe("TitleTagOutputSchema", () => {
  it("parses valid title/tag suggestion", () => {
    const valid = {
      title: "Launched new checkout flow with Stripe integration",
      tags: ["launch", "payments", "stripe"],
      suggestedKind: "shipped" as const,
    };

    const result = TitleTagOutputSchema.parse(valid);
    expect(result.tags).toHaveLength(3);
    expect(result.suggestedKind).toBe("shipped");
  });

  it("rejects too many tags", () => {
    const invalid = {
      title: "Did some work on the project this week",
      tags: ["one", "two", "three", "four", "five", "six"],
      suggestedKind: "shipped" as const,
    };

    expect(() => TitleTagOutputSchema.parse(invalid)).toThrow();
  });
});

describe("HallucinationCheckOutputSchema", () => {
  it("parses clean check", () => {
    const valid = {
      hasUngroundedClaims: false,
      issues: [],
    };

    const result = HallucinationCheckOutputSchema.parse(valid);
    expect(result.hasUngroundedClaims).toBe(false);
  });

  it("parses check with issues", () => {
    const valid = {
      hasUngroundedClaims: true,
      issues: [
        {
          claim: "Revenue increased 50% this month",
          reason: "No metric in evidence supports this percentage increase",
        },
      ],
    };

    const result = HallucinationCheckOutputSchema.parse(valid);
    expect(result.hasUngroundedClaims).toBe(true);
    expect(result.issues).toHaveLength(1);
  });
});
