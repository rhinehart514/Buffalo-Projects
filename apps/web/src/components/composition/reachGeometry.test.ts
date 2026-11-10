import { describe, expect, it } from "vitest";

import { reachShare } from "./reachGeometry";

describe("reachShare", () => {
  it("puts each rung further along, and never past the end", () => {
    const rungs = [20_000, 50_000, 150_000, 1_500_000].map(reachShare);
    expect(rungs).toEqual([...rungs].sort((a, b) => a - b));
    expect(rungs.at(-1)).toBeLessThanOrEqual(1);
    expect(reachShare(50_000_000)).toBe(1);
  });

  it("keeps the smallest amount visible", () => {
    expect(reachShare(500)).toBe(0.04);
  });
});
