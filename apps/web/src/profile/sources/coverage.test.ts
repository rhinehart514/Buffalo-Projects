import { describe, expect, it } from "vitest";

import {
  byWeek,
  COVERAGE,
  filledCount,
  folds,
  keyFor,
  wouldFill,
} from "./coverage";

describe("the coverage map", () => {
  it("keeps the Projects columns in order, then Sold and Reached", () => {
    expect(COVERAGE.map((c) => c.key)).toEqual([
      "days",
      "pace",
      "happened",
      "agents",
      "sessions",
      "when",
      "quiet",
      "sold",
      "reached",
    ]);
  });

  it("fills every Projects column from a repository, and folds nothing", () => {
    expect(filledCount(["repo"])).toBe(7);
    expect(folds(["repo"])).toBe(false);
  });

  it("fills what the charts read from a package, and nothing from a site's checks", () => {
    expect(filledCount(["package"])).toBe(6);
    expect(filledCount(["site"])).toBe(0);
  });

  it("folds a project with nothing, or only Plausible, connected", () => {
    expect(folds([])).toBe(true);
    expect(folds(["analytics"])).toBe(true);
  });

  it("says which cells a key would fill before it is pasted", () => {
    expect(wouldFill("stripe", ["repo"])).toEqual(["sold"]);
    expect(wouldFill("plausible", ["repo"])).toEqual(["reached"]);
    expect(wouldFill("stripe", [])).toEqual([
      "days",
      "pace",
      "sessions",
      "when",
      "quiet",
      "sold",
    ]);
    expect(wouldFill("stripe", ["payments"])).toEqual([]);
  });

  it("connects only Stripe and Plausible with a key here", () => {
    expect(COVERAGE.map(keyFor).filter(Boolean)).toEqual([
      "stripe",
      "plausible",
    ]);
  });

  it("sums days into weeks", () => {
    expect(byWeek([1, 1, 1, 1, 1, 1, 1, 2], 2)).toEqual([7, 2]);
  });
});
