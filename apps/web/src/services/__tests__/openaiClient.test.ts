import { describe, expect, it } from "vitest";

import { MODELS } from "../openaiClient";

describe("openaiClient model configuration", () => {
  it("uses Luna for fast work and Terra for deeper synthesis", () => {
    expect(MODELS.FAST).toBe("gpt-5.6-luna");
    expect(MODELS.STRONG).toBe("gpt-5.6-terra");
  });

  it("keeps the two workload tiers distinct", () => {
    expect(MODELS.FAST).not.toBe(MODELS.STRONG);
  });
});
