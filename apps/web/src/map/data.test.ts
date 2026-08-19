import { describe, expect, it } from "vitest";

import { getPublicMapItems } from "./data";

function openingCount(today: string): number {
  return getPublicMapItems(today).reduce(
    (total, item) => total + (item.kind === "job" ? item.openings.length : 0),
    0,
  );
}

describe("public map data freshness", () => {
  it("removes openings after their published deadline without a process restart", () => {
    expect(openingCount("2026-08-19")).toBe(644);
    expect(openingCount("2026-08-20")).toBeLessThan(644);
  });
});
