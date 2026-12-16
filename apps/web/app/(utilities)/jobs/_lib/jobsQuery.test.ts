import { matchesJobsQuery, readJobsQuery } from "./jobsQuery";

import type { BuffaloNowJob } from "@/queries/buffaloNow";

function job(fields: Partial<BuffaloNowJob>): BuffaloNowJob {
  return {
    title: "Events Manager",
    employer: "Buffalo Toronto Public Media",
    city: "Buffalo",
    location: "Buffalo, NY",
    employmentType: "full_time",
    annualMinimumPay: null,
    ...fields,
  } as BuffaloNowJob;
}

describe("the /jobs search", () => {
  it("reads a job type and an hourly pay from plain words", () => {
    expect(readJobsQuery("full time $25/hr")).toEqual({
      words: [],
      kind: "full-time",
      minimumAnnualPay: 52_000,
    });
    expect(readJobsQuery("part-time nurse at least $18.50 an hour")).toEqual({
      words: ["nurse"],
      kind: "part-time",
      minimumAnnualPay: 38_480,
    });
    expect(readJobsQuery("software $90k")).toMatchObject({
      words: ["software"],
      kind: null,
      minimumAnnualPay: 90_000,
    });
  });

  it("leaves a search with no type or pay as words", () => {
    expect(readJobsQuery("at the zoo")).toEqual({
      words: ["at", "the", "zoo"],
      kind: null,
      minimumAnnualPay: null,
    });
    expect(readJobsQuery("40 hours")).toMatchObject({
      minimumAnnualPay: null,
    });
  });

  it("compares hourly and yearly pay only where the posting states it", () => {
    const asked = readJobsQuery("full time $25/hr");
    // $53,500 a year is above $25 an hour (52,000 a year).
    expect(matchesJobsQuery(job({ annualMinimumPay: 53_500 }), asked)).toBe(
      true,
    );
    // $24 an hour is 49,920 a year.
    expect(matchesJobsQuery(job({ annualMinimumPay: 49_920 }), asked)).toBe(
      false,
    );
    // No stated pay never passes a pay ask.
    expect(matchesJobsQuery(job({ annualMinimumPay: null }), asked)).toBe(
      false,
    );
    expect(
      matchesJobsQuery(
        job({ annualMinimumPay: 60_000, employmentType: "part_time" }),
        asked,
      ),
    ).toBe(false);
  });
});
