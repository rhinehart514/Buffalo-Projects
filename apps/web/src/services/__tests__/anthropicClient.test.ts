import { describe, expect, it } from "vitest";

import { MODELS, calculateCost } from "../anthropicClient";

// The synthesis call in the join/onboarding flow was 404ing in production
// because the Sonnet model literal was malformed: "claude-sonnet-4-6-20250514"
// (the -20250514 suffix belongs to the deprecated claude-sonnet-4, not 4.6).
// These deterministic guards make a bad model literal fail CI instead of
// silently returning a 502 to the first builder who hits synthesis.
describe("anthropicClient model configuration", () => {
  it("uses current, correctly-formed model IDs", () => {
    expect(MODELS.SONNET).toBe("claude-sonnet-4-6");
    expect(MODELS.HAIKU).toBe("claude-haiku-4-5-20251001");
  });

  it("never carries the deprecated dated suffix on Sonnet 4.6", () => {
    expect(MODELS.SONNET).not.toMatch(/claude-sonnet-4-6-\d{8}/);
  });

  it("has a usable price for every configured model", () => {
    for (const id of Object.values(MODELS)) {
      const cost = calculateCost(id, 1_000, 1_000);
      expect(Number.isFinite(cost)).toBe(true);
      expect(cost).toBeGreaterThan(0);
    }
  });
});
