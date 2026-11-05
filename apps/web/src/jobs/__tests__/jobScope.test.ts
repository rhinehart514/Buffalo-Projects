import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { COVERAGE_LOG } from "../coverageLog";
import {
  countsInWnyLaborMarket,
  isInCoverage,
  isUsEligible,
  isWnyCompanySource,
  jobScope,
  type ScopedListing,
} from "../jobScope";

const BOARD = "43north-jobs-43north-org-jobs";
// A registry source (collectorConfigs.ts).
const REGISTRY =
  "seneca-buffalo-creek-casino-seneca-gaming-corporation-thebest8hours-com-were-serving-up-opportunities";

function listing(
  place: string | null,
  workMode = "unknown",
  sourceId = BOARD,
  country: string | null = null,
): ScopedListing {
  return {
    sourceId,
    workMode,
    location: {
      original: place,
      display: place,
      city: null,
      region: null,
      country,
    },
  };
}

describe("job scope", () => {
  it("takes WNY companies from the 43North board and the employer registry only", () => {
    expect(isWnyCompanySource(BOARD)).toBe(true);
    expect(isWnyCompanySource(REGISTRY)).toBe(true);
    expect(isWnyCompanySource("some-national-aggregator")).toBe(false);
  });

  it("counts a posting placed in WNY, remote or not", () => {
    expect(jobScope(listing("Buffalo, New York"))).toBe("wny");
    expect(jobScope(listing("Hybrid - Buffalo, New York", "hybrid"))).toBe(
      "wny",
    );
    expect(
      jobScope(listing("Buffalo, New York, United States; Remote", "remote")),
    ).toBe("wny");
  });

  // Postings the 2026-10-17 refresh dropped from the 43North board.
  it("lists US-remote postings at WNY companies apart from WNY counts", () => {
    for (const remote of [
      listing("United States - Remote", "remote", BOARD, "US"),
      listing("USA; Remote", "remote"),
      listing("Remote, US", "remote"),
      listing(
        "New York, New York, United States; Chicago, Illinois; Toronto, Ontario",
        "remote",
      ),
      listing("United States - Remote"),
    ]) {
      expect(jobScope(remote)).toBe("remote-us");
      expect(isInCoverage(remote)).toBe(true);
      expect(countsInWnyLaborMarket(remote)).toBe(false);
    }
  });

  it("keeps out remote roles limited to other countries or to nobody named", () => {
    for (const remote of [
      listing("Pakistan - Remote", "remote", BOARD, "PK"),
      listing("Canada - Remote", "remote", BOARD, "CA"),
      listing("India - Remote", "remote"),
      listing("Monterrey - Remote", "remote"),
      listing("Remote - Islamabad & Lahore", "remote"),
      listing("Remote job", "remote"),
    ]) {
      expect(jobScope(remote)).toBe("outside");
    }
  });

  it("keeps out on-site and hybrid roles located elsewhere", () => {
    expect(jobScope(listing("Rochester, New York"))).toBe("outside");
    expect(
      jobScope(listing("Canada - Remote; Hybrid - Toronto", "hybrid")),
    ).toBe("outside");
    expect(jobScope(listing("Austin, Texas", "onsite", REGISTRY))).toBe(
      "outside",
    );
  });

  it("does not take remote US roles from a source outside the coverage universe", () => {
    expect(
      jobScope(listing("United States - Remote", "remote", "aggregator")),
    ).toBe("outside");
  });

  it("reads US eligibility only from what the posting states", () => {
    expect(
      isUsEligible(listing("Remote", "remote", BOARD, "US").location),
    ).toBe(true);
    expect(isUsEligible(listing("Remote, Michigan").location)).toBe(true);
    expect(isUsEligible(listing("Remote").location)).toBe(false);
  });
});

describe("coverage log", () => {
  it("is dated and newest first", () => {
    const dates = COVERAGE_LOG.map((entry) => entry.date);
    expect(dates.every((date) => /^\d{4}-\d{2}-\d{2}$/u.test(date))).toBe(true);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});
