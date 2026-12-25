import { describe, expect, it } from "vitest";

import { compareSources, shadowReportText } from "./refreshShadow";

const source = (id: string, status: string, observed: number) => ({
  id,
  status,
  observed,
});

describe("compareSources", () => {
  it("ignores a day of churn and names what the server read worse", () => {
    const result = compareSources(
      [
        source("steady", "complete", 100),
        source("walled", "complete", 40),
        source("thin", "complete", 50),
        source("opened", "failed", 0),
        source("down-both", "failed", 0),
        source("missing", "complete", 3),
      ],
      [
        source("steady", "complete", 92),
        source("walled", "failed", 0),
        source("thin", "partial", 10),
        source("opened", "complete", 7),
        source("down-both", "failed", 0),
      ],
    );
    expect(result.same).toBe(2);
    expect(result.differences.map((d) => [d.id, d.verdict])).toEqual([
      ["missing", "worse"],
      ["thin", "worse"],
      ["walled", "worse"],
      ["opened", "better"],
    ]);
  });

  it("says nothing was published", () => {
    const empty = compareSources([], []);
    expect(
      shadowReportText({
        runId: "cloud-1",
        publishedAt: "2026-12-25T12:17:00.000Z",
        jobs: empty,
        events: empty,
      }),
    ).toContain("Nothing was published.");
  });
});
