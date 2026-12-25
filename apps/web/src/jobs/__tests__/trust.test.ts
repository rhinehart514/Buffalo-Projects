import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { annualMinimumPay } from "../facts";
import {
  applyDestination,
  confirmationPlace,
  formatPay,
  isAlwaysHiring,
  possessive,
} from "../listingTrust";
import { employerPayRange } from "../payFactAdmission";
import { PUBLISHED_JOBS_SNAPSHOT } from "../publishedSnapshot";
import type { JobSourceRun, PublishedJob } from "../schema";
import { toPublicJob } from "../searchHelpers";
import { employerStatedPay, jobSourceConfirmation } from "../trust";

import { groupRequisitions } from "@/queries/jobListingPresentation";

const GENERATED_AT = "2026-10-16T11:17:14.277Z";
const EARLIER = "2026-10-13T10:00:00.000Z";

const base = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
  (job) => job.sourceTier === "canonical-employer",
)!;

function job(overrides: Partial<PublishedJob> = {}): PublishedJob {
  return {
    ...base,
    sourceId: "geico-workday",
    employer: "GEICO",
    source: {
      ...base.source,
      organization: "GEICO",
      sourceUrl: "https://geico.example/jobs",
    },
    evidenceBasis: "checked-at-source",
    checkedAt: GENERATED_AT,
    compensation: null,
    facts: { ...base.facts, pay: null },
    ...overrides,
  };
}

function run(overrides: Partial<JobSourceRun> = {}): JobSourceRun {
  return {
    sourceId: "geico-workday",
    organization: "GEICO",
    collector: "workday",
    status: "healthy",
    attemptedAt: GENERATED_AT,
    lastSuccessfulAt: GENERATED_AT,
    observed: 10,
    published: 10,
    previous: 9,
    reason: null,
    ...overrides,
  };
}

describe("jobSourceConfirmation", () => {
  it("claims current only when the job's own source ran cleanly", () => {
    expect(
      jobSourceConfirmation(job(), {
        generatedAt: GENERATED_AT,
        sourceRuns: [run()],
      }),
    ).toEqual({
      state: "current",
      at: GENERATED_AT,
      sourceName: "GEICO",
      sourceIsEmployer: true,
      sourceUrl: "https://geico.example/jobs",
    });
  });

  it("falls back to the last successful scan when the source was retained", () => {
    const confirmation = jobSourceConfirmation(
      job({ evidenceBasis: "retained-after-failure", checkedAt: EARLIER }),
      {
        generatedAt: GENERATED_AT,
        sourceRuns: [run({ status: "retained", lastSuccessfulAt: EARLIER })],
      },
    );
    expect(confirmation.state).toBe("last");
    expect(confirmation.at).toBe(EARLIER);
  });

  it("does not claim current for a failed, partial, or missing run", () => {
    for (const sourceRuns of [
      [run({ status: "failed", lastSuccessfulAt: null })],
      [run({ status: "partial" })],
      [],
    ]) {
      const confirmation = jobSourceConfirmation(job({ checkedAt: EARLIER }), {
        generatedAt: GENERATED_AT,
        sourceRuns,
      });
      expect(confirmation.state).toBe("last");
      expect(confirmation.at <= GENERATED_AT).toBe(true);
    }
  });

  it("never treats a retained job as current even beside a healthy run", () => {
    expect(
      jobSourceConfirmation(job({ evidenceBasis: "retained-after-failure" }), {
        generatedAt: GENERATED_AT,
        sourceRuns: [run()],
      }).state,
    ).toBe("last");
  });

  it("names a republishing board instead of the employer", () => {
    const confirmation = jobSourceConfirmation(
      job({
        employer: "ACV Auctions",
        source: { ...base.source, organization: "43North" },
      }),
      { generatedAt: GENERATED_AT, sourceRuns: [run()] },
    );
    expect(confirmation.sourceIsEmployer).toBe(false);
    expect(confirmationPlace(confirmation)).toBe("43North’s job board");
  });

  it("treats a legal suffix as the same employer", () => {
    const confirmation = jobSourceConfirmation(
      job({
        employer: "Calspan LLC",
        source: { ...base.source, organization: "Calspan" },
      }),
      { generatedAt: GENERATED_AT, sourceRuns: [run()] },
    );
    expect(confirmation.sourceIsEmployer).toBe(true);
  });

  it("reads every published job without throwing", () => {
    for (const published of PUBLISHED_JOBS_SNAPSHOT.jobs) {
      const confirmation = jobSourceConfirmation(
        published,
        PUBLISHED_JOBS_SNAPSHOT,
      );
      expect(Number.isNaN(new Date(confirmation.at).getTime())).toBe(false);
    }
  });
});

describe("employerStatedPay", () => {
  it("prefers the hiring system's pay field", () => {
    expect(
      employerStatedPay(
        job({
          compensation: {
            original: "$22 - $25 per hour",
            currency: "USD",
            min: 22,
            max: 25,
            period: "hour",
            provenance: "disclosed",
            annualMin: null,
            annualMax: null,
            annualization: "not_available",
          },
        }),
      ),
    ).toBe("$22–$25 an hour");
  });

  it("uses pay quoted from the employer's description", () => {
    expect(
      employerStatedPay(
        job({
          facts: {
            ...base.facts,
            pay: {
              value: { min: 19, max: 21, period: "hour", currency: "USD" },
              quote: "Hourly wage of $19.00 - 21.00",
              origin: "description",
            },
          },
        }),
      ),
    ).toBe("$19–$21 an hour");
  });

  it("returns null when the employer posted no pay", () => {
    expect(employerStatedPay(job())).toBeNull();
  });

  it("shows the hiring system's hourly pay to the cent, as the list does", () => {
    // The job page once read "$28–$30 per hour" while the list read
    // "$27.89–$30.29 an hour" for the same posting.
    expect(
      employerStatedPay(
        job({
          compensation: {
            original: null,
            currency: "USD",
            min: 27.89,
            max: 30.29,
            period: "hour",
            provenance: "disclosed",
            annualMin: null,
            annualMax: null,
            annualization: "not_available",
          },
        }),
      ),
    ).toBe("$27.89–$30.29 an hour");
  });

  function worded(original: string) {
    return job({
      compensation: {
        original,
        currency: null,
        min: null,
        max: null,
        period: "hour",
        provenance: "unknown",
        annualMin: null,
        annualMax: null,
        annualization: "not_available",
      },
    });
  }

  it("never calls a year's salary an hourly rate", () => {
    // Catholic Health's nurse anesthetist postings, as published 10/30.
    expect(employerStatedPay(worded("200,366 - 300,539  per hour"))).toBe(
      "200,366 - 300,539 a year (posted as “per hour”)",
    );
  });

  it("drops a period no reading of the amounts fits", () => {
    expect(employerStatedPay(worded("$900 - $1,200 per hour"))).toBe(
      "$900 - $1,200 (employer’s wording)",
    );
  });

  it("treats an empty editor box as no pay, not as the employer's wording", () => {
    // GTI Fabrication's pay field, as published 12/14.
    expect(employerStatedPay(worded("<p>&nbsp;</p>"))).toBeNull();
  });

  it("keeps employer wording that is not a rate as written", () => {
    expect(employerStatedPay(worded("$4,500 per 3 credit hour course"))).toBe(
      "$4,500 per 3 credit hour course (employer’s wording)",
    );
  });
});

describe("employerStatedPay provenance and non-base pay", () => {
  const field = {
    original: "$22 - $25 per hour",
    currency: "USD",
    min: 22,
    max: 25,
    period: "hour",
    provenance: "disclosed",
    annualMin: null,
    annualMax: null,
    annualization: "not_available",
  } as const;
  const described = (quote: string, min: number, max: number) =>
    job({
      facts: {
        ...base.facts,
        pay: {
          value: { min, max, period: "month", currency: "USD" },
          quote,
          origin: "description",
        },
      },
    });

  it("never shows an estimated pay field as the employer's pay", () => {
    expect(employerStatedPay(job({ compensation: field }))).not.toBeNull();
    expect(
      employerStatedPay(
        job({ compensation: { ...field, provenance: "estimated" } }),
      ),
    ).toBeNull();
  });

  it("never counts commission, averages, OTE, bonus or tips as stated pay", () => {
    for (const quote of [
      "Average monthly commission: $2,003 a month",
      "OTE of $2,003 a month",
      "Earn $2,003 a month in tips",
      "Bonus potential $2,003 a month",
      "Our consultants earn $2,003 a month, including commission",
    ]) {
      expect(employerStatedPay(described(quote, 2_003, 2_003))).toBeNull();
    }
    expect(
      employerStatedPay(
        job({
          compensation: {
            ...field,
            original: "$22 - $25 per hour average with commission",
          },
        }),
      ),
    ).toBeNull();
  });

  it("keeps a stated base with commission added on top", () => {
    expect(
      employerStatedPay(
        described("$2,000 - $2,400 a month plus commission", 2_000, 2_400),
      ),
    ).not.toBeNull();
    expect(
      employerStatedPay(
        described("$2,000 - $2,400 a month + commission", 2_000, 2_400),
      ),
    ).not.toBeNull();
  });
});

describe("applyDestination", () => {
  const confirmation = {
    state: "current",
    at: GENERATED_AT,
    sourceName: "43North",
    sourceIsEmployer: false,
    sourceUrl: "https://jobs.43north.org/jobs",
  } as const;

  it("names the host the apply redirect lands on, not the board", () => {
    expect(
      applyDestination(
        "https://www.employer.example/careers/123",
        confirmation,
      ),
    ).toBe("employer.example");
  });

  it("falls back to the source when the link has no host", () => {
    expect(applyDestination("not a url", confirmation)).toBe(
      "43North’s job board",
    );
  });
});

describe("employerPayRange", () => {
  const disclosed = {
    original: "$22 - $25 per hour",
    currency: "USD",
    min: 22,
    max: 25,
    period: "hour",
    provenance: "disclosed",
    annualMin: null,
    annualMax: null,
    annualization: "not_available",
  } as const;

  it("returns the amounts behind the posted pay", () => {
    expect(employerPayRange(job({ compensation: disclosed }))).toEqual({
      min: 22,
      max: 25,
      period: "hour",
      currency: "USD",
    });
    expect(
      employerPayRange(
        job({
          facts: {
            ...base.facts,
            pay: {
              value: { min: 19, max: 21, period: "hour", currency: "USD" },
              quote: "Hourly wage of $19.00 - 21.00",
              origin: "description",
            },
          },
        }),
      ),
    ).toEqual({ min: 19, max: 21, period: "hour", currency: "USD" });
  });

  it("never returns an estimate or pay that is not a rate", () => {
    expect(
      employerPayRange(
        job({ compensation: { ...disclosed, provenance: "estimated" } }),
      ),
    ).toBeNull();
    expect(
      employerPayRange(
        job({
          compensation: {
            ...disclosed,
            original: "$4,500 per 3 credit hour course",
            min: 4_500,
            max: 4_500,
            period: "unknown",
          },
        }),
      ),
    ).toBeNull();
    expect(employerPayRange(job())).toBeNull();
  });
});

describe("listing helpers", () => {
  it("moves postings over 180 days old to always hiring", () => {
    expect(isAlwaysHiring("2026-04-01T00:00:00Z", GENERATED_AT)).toBe(true);
    expect(isAlwaysHiring("2026-05-01T00:00:00Z", GENERATED_AT)).toBe(false);
    expect(isAlwaysHiring(null, GENERATED_AT)).toBe(false);
    expect(isAlwaysHiring("not a date", GENERATED_AT)).toBe(false);
  });

  it("groups requisitions a reader cannot tell apart, keeping order", () => {
    const groups = groupRequisitions([
      {
        id: "a",
        employer: "ECMC",
        title: "General Duty Nurse",
        location: "Buffalo, NY",
      },
      {
        id: "b",
        employer: "ECMC",
        title: "Registrar",
        location: "Buffalo, NY",
      },
      {
        id: "c",
        employer: "ecmc",
        title: "General duty nurse ",
        location: "Buffalo NY",
      },
      {
        id: "d",
        employer: "ECMC",
        title: "General Duty Nurse",
        location: "Amherst, NY",
      },
    ]);
    expect(groups.map((group) => group.jobs.map((entry) => entry.id))).toEqual([
      ["a", "c"],
      ["b"],
      ["d"],
    ]);
    expect(groups[0]?.title).toBe("General Duty Nurse");
  });

  it("writes possessives and pay the way people read them", () => {
    expect(possessive("GEICO")).toBe("GEICO’s");
    expect(possessive("Wegmans")).toBe("Wegmans’");
    expect(
      formatPay({ min: 74193, max: null, period: "year", currency: "USD" }),
    ).toBe("$74,193 a year");
    expect(
      formatPay({ min: 52000.5, max: null, period: "year", currency: "USD" }),
    ).toBe("$52,000.50 a year");
    expect(
      formatPay({ min: 25.5, max: 30, period: "hour", currency: "CAD" }),
    ).toBe("CA$25.50–CA$30.00 an hour");
  });

  it("never prints a currency code the source did not state", () => {
    // A description parse read "per" as the currency: "29.81 PER–38.46 PER".
    expect(
      formatPay({ min: 29.81, max: 38.46, period: "hour", currency: "PER" }),
    ).toBe("$29.81–$38.46 an hour");
  });
});

describe("employerStatedPay wording without an amount", () => {
  it("treats a note about pay as no pay posted", () => {
    // A hiring system's pay field, as published 12/15.
    expect(
      employerStatedPay(
        job({
          compensation: {
            original:
              "<div><i>Please note the pay range for this position starts as listed in the job posting.</i></div>",
            currency: null,
            min: null,
            max: null,
            period: "year",
            provenance: "unknown",
            annualMin: null,
            annualMax: null,
            annualization: "not_available",
          },
        }),
      ),
    ).toBeNull();
  });
});

describe("one rule for the employer's own pay", () => {
  const commission = {
    original: "$2,003 average monthly commission",
    currency: "USD",
    min: 2003,
    max: null,
    period: "month",
    provenance: "disclosed",
    annualMin: null,
    annualMax: null,
    annualization: "not_available",
  } as const;
  const hourly = {
    value: { min: 18, max: 18, period: "hour", currency: "USD" },
    quote: "The base rate is $18 an hour",
    origin: "description",
  } as const;

  it("shows, serves and compares the same pay when the field is not base pay", () => {
    const opening = job({
      compensation: commission,
      facts: { ...base.facts, pay: hourly },
    });
    expect(employerStatedPay(opening)).toBe("$18 an hour");
    expect(employerPayRange(opening)).toEqual(hourly.value);
    expect(annualMinimumPay(opening)).toBe(18 * 2080);
    expect(toPublicJob(opening, GENERATED_AT).facts.pay).toEqual(hourly);
  });

  it("serves no pay the site would not show", () => {
    const opening = job({
      compensation: null,
      facts: {
        ...base.facts,
        pay: { ...hourly, quote: "$18 an hour average with tips" },
      },
    });
    expect(employerStatedPay(opening)).toBeNull();
    expect(annualMinimumPay(opening)).toBeNull();
    expect(toPublicJob(opening, GENERATED_AT).facts.pay).toBeNull();
  });
});
