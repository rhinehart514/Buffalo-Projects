import { describe, expect, it } from "vitest";

import { getBuffaloNowProjection } from "./buffaloNow";
import { listJobRoles, type PostedPaySummary } from "./jobRoles";
import { compactPostedPay, roleTitleWithPay } from "./roleTitles";

import { TITLE_LIMIT } from "@/lib/searchSnippet";

function summary(overrides: Partial<PostedPaySummary>): PostedPaySummary {
  return {
    period: "hour",
    postings: 10,
    employers: 3,
    low: 18,
    high: 40,
    medianLow: 24.5,
    medianHigh: 30.25,
    ...overrides,
  };
}

describe("compact posted pay", () => {
  it("rounds the typical range outward", () => {
    expect(compactPostedPay([summary({})])).toBe("$24–$31/hr");
    expect(
      compactPostedPay([
        summary({
          period: "year",
          medianLow: 62_400,
          medianHigh: 84_100,
          postings: 6,
        }),
      ]),
    ).toBe("$62k–$85k/yr");
  });

  it("uses the period most postings list pay in", () => {
    expect(
      compactPostedPay([
        summary({ postings: 5 }),
        summary({
          period: "year",
          postings: 9,
          medianLow: 70_000,
          medianHigh: 70_000,
        }),
      ]),
    ).toBe("$70k/yr");
  });

  it("says nothing without a median", () => {
    expect(compactPostedPay([])).toBeNull();
    expect(
      compactPostedPay([summary({ medianLow: null, medianHigh: null })]),
    ).toBeNull();
  });
});

describe("role titles with pay", () => {
  it("leads with the searched name and fits a search result", () => {
    expect(
      roleTitleWithPay(
        {
          name: "Licensed Practical Nurse",
          openings: 18,
          pay: [summary({})],
        },
        "LPN",
        "fallback",
      ),
    ).toBe("LPN Jobs in Buffalo, NY: $24–$31/hr, 18 openings");
  });

  it("keeps the fallback when pay is not posted often enough", () => {
    expect(
      roleTitleWithPay(
        { name: "Registered Nurse", openings: 4, pay: [] },
        "RN",
        "RN (Registered Nurse) Jobs in Buffalo, NY: 4 openings",
      ),
    ).toBe("RN (Registered Nurse) Jobs in Buffalo, NY: 4 openings");
  });

  it("fits every current role page title in 60 characters", () => {
    const roles = listJobRoles(getBuffaloNowProjection());
    for (const role of roles) {
      const title = roleTitleWithPay(role, null, "fallback");
      expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT);
      if (title !== "fallback") {
        expect(title).toMatch(/\$\d+k?(–\$\d+k?)?\/(hr|yr)/u);
      }
    }
  });
});
