import {
  type JobsQuery,
  matchesJobsQuery as matches,
  readJobsQuery,
} from "./jobsQuery";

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

const matchesJobsQuery = (row: BuffaloNowJob, asked: JobsQuery) =>
  matches(row, asked, [row.title, row.employer, row.city, row.location]);

describe("the /jobs search", () => {
  it("reads a job type and an hourly pay from plain words", () => {
    expect(readJobsQuery("full time $25/hr")).toEqual({
      words: [],
      kind: "full-time",
      facets: [],
      minimumAnnualPay: 52_000,
    });
    expect(readJobsQuery("part-time nurse at least $18.50 an hour")).toEqual({
      words: ["nurse"],
      kind: "part-time",
      facets: [],
      minimumAnnualPay: 38_480,
    });
    expect(readJobsQuery("software $90k")).toMatchObject({
      words: ["software"],
      kind: null,
      minimumAnnualPay: 90_000,
    });
  });

  it("leaves a search with no type or pay as words", () => {
    expect(readJobsQuery("the zoo")).toEqual({
      words: ["zoo"],
      kind: null,
      facets: [],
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

  it("keeps what was said: filler, punctuation, facets and word starts", () => {
    expect(readJobsQuery("I'm looking for a nurse job").words).toEqual([
      "nurse",
    ]);
    expect(readJobsQuery("nurse at ECMC").words).toEqual(["nurse", "ecmc"]);
    expect(readJobsQuery("jobs with no degree")).toMatchObject({
      words: [],
      facets: ["no-degree"],
    });
    expect(readJobsQuery("warehouse job near Tonawanda,").words).toEqual([
      "warehouse",
      "tonawanda",
    ]);
    expect(readJobsQuery("no degree remote part time")).toMatchObject({
      words: [],
      kind: "part-time",
      facets: ["no-degree", "remote"],
    });
    const remote = readJobsQuery("remote");
    expect(matchesJobsQuery(job({ workMode: "remote" }), remote)).toBe(true);
    expect(matchesJobsQuery(job({ workMode: "onsite" }), remote)).toBe(false);
    const it = readJobsQuery("IT");
    expect(matchesJobsQuery(job({ title: "Accounting Clerk" }), it)).toBe(
      false,
    );
    expect(matchesJobsQuery(job({ title: "IT Support" }), it)).toBe(true);
    expect(
      matchesJobsQuery(job({ city: "Tonawanda" }), readJobsQuery("tonawanda,")),
    ).toBe(true);
    expect(
      matchesJobsQuery(
        job({ title: "Warehouse Associate" }),
        readJobsQuery("ware job"),
      ),
    ).toBe(true);
    // An apostrophe is typed or left out; the employer is the same.
    for (const typed of ["Lowe's", "Lowe\u2019s", "lowes"]) {
      expect(
        matchesJobsQuery(
          job({ employer: "Lowe\u2019s" }),
          readJobsQuery(typed),
        ),
      ).toBe(true);
    }
    // Two letters are a whole word; a longer one may be a plural.
    const isIt = (title: string) =>
      matchesJobsQuery(job({ title }), readJobsQuery("IT"));
    expect([isIt("Item Processor"), isIt("IT Support")]).toEqual([false, true]);
    expect(readJobsQuery("no degree needed").facets).toEqual(["no-degree"]);
  });
});
