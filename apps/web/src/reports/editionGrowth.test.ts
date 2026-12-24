import { describe, expect, it } from "vitest";

import { change, editionCoverage, editionGrowth } from "./editionGrowth";
import { findJobsEdition, JOBS_EDITIONS } from "./editions";
import type { JobsEdition } from "./jobsEdition";

const SEPTEMBER = findJobsEdition("2026-09")!;
const OCTOBER = findJobsEdition("2026-10")!;

describe("editionGrowth", () => {
  it("splits October into the sources September also read and the new ones", () => {
    const growth = editionGrowth(OCTOBER, JOBS_EDITIONS)!;
    expect(growth.previous.edition).toBe("2026-09");
    expect(growth.matched).toHaveLength(17);
    expect(growth.matchedBefore).toBe(1004);
    expect(growth.matchedAfter).toBe(982);
    expect(growth.added).toHaveLength(15);
    expect(growth.addedOpenings).toBe(1434);
    expect(growth.matchedAfter + growth.addedOpenings).toBe(OCTOBER.openings);
    expect(growth.dropped).toEqual([]);
    expect(growth.grew + growth.held + growth.fell).toBe(17);
  });

  it("compares pay only between editions that counted it the same way", () => {
    const next: JobsEdition = {
      ...OCTOBER,
      edition: "2026-11",
      payBasis: "employer-stated",
    };
    expect(editionGrowth(OCTOBER, JOBS_EDITIONS)!.payShareBefore).toBeCloseTo(
      27 / 1004,
    );
    expect(editionGrowth(next, [next, OCTOBER])!.payShareBefore).toBeNull();
    const later: JobsEdition = { ...next, edition: "2026-12" };
    expect(editionGrowth(later, [next, OCTOBER])!.payShareBefore).toBeCloseTo(
      721 / 2416,
    );
  });

  it("has nothing to compare for the first edition", () => {
    expect(
      editionGrowth(findJobsEdition("2026-08")!, JOBS_EDITIONS),
    ).toBeNull();
  });

  it("reads every edition against the same BLS benchmark", () => {
    const september = editionCoverage(SEPTEMBER).total;
    const october = editionCoverage(OCTOBER).total;
    expect(october.expectedOpenings).toBe(september.expectedOpenings);
    expect(october.postings).toBe(2416);
    expect(october.coverage!).toBeGreaterThan(september.coverage!);
  });

  it("states change as a ratio", () => {
    expect(change(1004, 982)).toBeCloseTo(-0.0219, 3);
    expect(change(0, 5)).toBeNull();
  });
});
