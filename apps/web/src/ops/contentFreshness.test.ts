import { describe, expect, it } from "vitest";

import { checkFreshness, expectedEdition } from "./contentFreshness";

const current = {
  jobsEditions: ["2026-09", "2026-10"],
  techPulseEditions: ["2026-10"],
  accuracyCheckedOn: "2026-11-02",
  guideReviews: { "/guides/a": "2026-10-20" },
  snapshots: { "Jobs snapshot": "2026-11-09T11:00:00Z" },
};

describe("content freshness", () => {
  it("expects last month's edition only after its due day", () => {
    expect(expectedEdition(new Date("2026-11-03T12:00:00Z"), 3)).toBe(
      "2026-09",
    );
    expect(expectedEdition(new Date("2026-11-04T12:00:00Z"), 3)).toBe(
      "2026-10",
    );
    expect(expectedEdition(new Date("2027-01-05T12:00:00Z"), 3)).toBe(
      "2026-12",
    );
  });

  it("passes when every write-up is inside its window", () => {
    expect(checkFreshness(current, new Date("2026-11-10T12:00:00Z"))).toEqual(
      [],
    );
  });

  it("names each late write-up", () => {
    const issues = checkFreshness(
      {
        jobsEditions: ["2026-09"],
        techPulseEditions: [],
        accuracyCheckedOn: "2026-10-26",
        guideReviews: { "/guides/a": "2026-08-24" },
        snapshots: { "Jobs snapshot": "2026-11-01T11:00:00Z", Events: null },
      },
      new Date("2026-11-10T12:00:00Z"),
    );
    expect(issues.map((issue) => issue.item)).toEqual([
      "Buffalo jobs monthly edition",
      "WNY tech hiring",
      "Weekly job accuracy check",
      "/guides/a",
      "Jobs snapshot",
      "Events",
    ]);
    expect(issues[0]?.problem).toBe(
      "newest edition is 2026-09; 2026-10 is due",
    );
  });

  it("allows a guide exactly at its limit", () => {
    const issues = checkFreshness(
      { ...current, guideReviews: { "/guides/a": "2026-09-26" } },
      new Date("2026-11-10T12:00:00Z"),
    );
    expect(issues).toEqual([]);
  });
});
