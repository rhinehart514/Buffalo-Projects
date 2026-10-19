import { describe, expect, it } from "vitest";

import { employerDaysListed } from "./jobHistoryLedger";
import { MIN_DAYS_LISTED_SAMPLE } from "./listingTenure";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobCollectionSlugs } from "@/queries/jobCollections";

describe("employerDaysListed on the committed history", () => {
  it("reports only employers with enough closed postings, and some have them", () => {
    const results = listJobCollectionSlugs(
      "employer",
      getBuffaloNowProjection(),
    ).map(employerDaysListed);

    expect(results.some((result) => result !== null)).toBe(true);
    for (const result of results) {
      if (result) {
        expect(result.postings).toBeGreaterThanOrEqual(MIN_DAYS_LISTED_SAMPLE);
        expect(Number.isInteger(result.days)).toBe(true);
      }
    }
  });

  it("finds nothing for an employer the history never listed", () => {
    expect(employerDaysListed("no-such-employer")).toBeNull();
  });
});
