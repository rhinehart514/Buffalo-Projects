import { describe, expect, it } from "vitest";

import { MODELS } from "../openaiClient";

describe("openaiClient model configuration", () => {
  it("uses Luna for fast interpretation and source checks", () => {
    expect(MODELS.FAST).toBe("gpt-5.6-luna");
  });
});
