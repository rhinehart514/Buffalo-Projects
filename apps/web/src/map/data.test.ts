import { describe, expect, it } from "vitest";

import { getPublicMapItems } from "./data";

import { getPublicJobs } from "@/jobs/publicIndex";

function openingCount(today: string): number {
  return getPublicMapItems(today).reduce(
    (total, item) => total + (item.kind === "job" ? item.openings.length : 0),
    0,
  );
}

describe("public map data freshness", () => {
  it("publishes every active opening from the refreshed snapshot", () => {
    const checkedAt = "2026-08-24";
    const activeJobs = getPublicJobs(checkedAt);

    expect(activeJobs.length).toBeGreaterThan(0);
    expect(openingCount(checkedAt)).toBe(activeJobs.length);
  });
});
