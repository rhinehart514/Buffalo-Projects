import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

/**
 * The automated audit, replayed against records the 2026-10-19 manual audit
 * found wrong and `jobs:audit` missed: it read employment type only through
 * the collectors' own parsed fields, called the employer's non-rate pay
 * "missing" whatever the page showed, matched UB's "$0.00" to itself, and
 * dropped West Herr's base wage because the next sentence mentions a bonus.
 */

import {
  TEGNA_PHOTOJOURNALIST,
  WEST_HERR_CSR_PAGE_TEXT,
} from "../../__fixtures__/audit-2026-10-19";
import type { CollectorFetchOptions } from "../../collectors/types";
import type { NormalizedLocation } from "../../schema";
import { classifyJob, type ShownJob } from "../classify";
import { renderedPageMismatches } from "../renderedPage";
import {
  readSource,
  statedPayAmounts,
  type ObservedPosting,
  type SourceObservation,
} from "../sourceRead";

const CHECKED_ON = "2026-10-19";

function fetchOptions(pages: Map<string, string>): CollectorFetchOptions {
  return {
    retries: 0,
    fetcher: async (url) => {
      const body = pages.get(url);
      const response = new Response(body ?? "", {
        status: body === undefined ? 404 : 200,
      });
      return {
        ok: response.ok,
        status: response.status,
        url,
        headers: response.headers,
        body: response.body,
        text: () => response.text(),
      };
    },
  };
}

const BUFFALO: NormalizedLocation = {
  original: "Buffalo, NY",
  display: "Buffalo, NY",
  address: null,
  city: "Buffalo",
  region: "NY",
  postalCode: null,
  country: "US",
  workMode: "unknown",
  latitude: null,
  longitude: null,
};

function shownJob(overrides: Partial<ShownJob>): ShownJob {
  return {
    jobId: "audit:1",
    sourceId: "audit",
    employer: "Employer",
    title: "Role",
    url: "https://example.com/jobs/1",
    location: BUFFALO,
    employmentType: "unknown",
    postedAt: null,
    pay: null,
    payText: null,
    hasDescription: true,
    ...overrides,
  };
}

function posting(overrides: Partial<ObservedPosting>): SourceObservation {
  return {
    kind: "posting",
    applyLinkBroken: false,
    posting: {
      via: "page-text",
      titles: [],
      location: null,
      employmentType: null,
      postedOn: null,
      payAmounts: null,
      descriptionChars: null,
      ...overrides,
    },
  };
}

function errors(job: ShownJob, observation: SourceObservation) {
  const result = classifyJob(job, observation, CHECKED_ON);
  return result.verdict === "error" ? result.errors : [];
}

describe("employment type from the source's raw words", () => {
  it("reads Tops' 'part-time openings' from the page text (audit rows 29, 30, 53, 59)", async () => {
    const url =
      "https://careers.northeastgrocery.com/Tops/job/Lockport-Apply-Now%21-Store-Associate-38-Wrights-Corners-NY-14094/1244499700/";
    const page = `<html><head><title>Apply Now! Store Associate #38 Wrights Corners Job Details | Northeast Grocery</title></head><body><main><p>Pay Rate Starting at: $16.00/ hr Rates of pay are determined by previous experience and labor contract seniority.</p><h2>SUMMARY</h2><p>Tops Markets is accepting applications for current and future part-time openings. A brief description of each department is listed below. Tops has a history of promoting from within and all full-time positions are posted internally first, so a part-time position could lead to a long career with us.</p></main></body></html>`;
    const observation = await readSource(
      { url, applicationUrl: url },
      fetchOptions(new Map([[url, page]])),
    );
    expect(observation).toMatchObject({
      kind: "posting",
      posting: { via: "page-text", employmentType: "part_time" },
    });
    // What the site showed on 10/19 is now an error, not a pass.
    expect(errors(shownJob({}), observation)).toContainEqual({
      type: "employment-type",
      shown: "unknown",
      source: "part_time",
    });
  });

  it("reads a Full-time title from the page title (audit row 19)", async () => {
    const url =
      "https://careers.northeastgrocery.com/Tops/job/Amherst-Full-time-Night-Operations-Mgr-Buffalo-North-Dist_-NY-14228/1439202900/";
    const page = `<html><head><title>Full-time Night Operations Mgr Buffalo North Dist. Job Details | Northeast Grocery</title></head><body><main><p>Pay starts at $22.00. Pay is based on experience.</p><p>The Night Operations Manager is a well-rounded individual responsible for knowing all opening and closing procedures and enforcing all proper operating procedures throughout the store to create a positive work environment for associates and a positive shopping experience for the customer.</p><ul><li>Maintains Remarkable Customer Service and customer relations, as well as maintaining acceptable service levels</li><li>Reacts to all customer concerns quickly and effectively while following policies and procedures to provide the best experience possible</li></ul></main></body></html>`;
    await expect(
      readSource(
        { url, applicationUrl: url },
        fetchOptions(new Map([[url, page]])),
      ),
    ).resolves.toMatchObject({
      posting: { employmentType: "full_time" },
    });
  });

  it("reads Greenhouse 'Employee Type' metadata from the API record (audit rows 25, 47)", async () => {
    const url =
      "https://boards.greenhouse.io/tegnainc/jobs/5152224007?gh_jid=5152224007";
    const api =
      "https://boards-api.greenhouse.io/v1/boards/tegnainc/jobs/5152224007?content=true";
    await expect(
      readSource(
        { url, applicationUrl: url },
        fetchOptions(new Map([[api, JSON.stringify(TEGNA_PHOTOJOURNALIST)]])),
      ),
    ).resolves.toMatchObject({
      kind: "posting",
      posting: { via: "greenhouse-api", employmentType: "full_time" },
    });
  });
});

describe("pay as the page shows it", () => {
  it("passes Buffalo State's per-course pay shown in the employer's words (audit row 9)", () => {
    const source = posting({ via: "peopleadmin-page", payAmounts: [4_500] });
    expect(
      errors(
        shownJob({
          payText:
            "Salary Range: $4,500 per 3 credit hour course (employer’s wording)",
        }),
        source,
      ),
    ).toEqual([]);
    // Before the fix the page said "Pay not posted by employer".
    expect(errors(shownJob({}), source)).toEqual([
      { type: "pay-missing", shown: "no pay shown", source: "$4,500" },
    ]);
  });

  it("flags UB's $0.00 as wrong pay, not a match (audit rows 34, 44)", () => {
    expect(
      errors(
        shownJob({
          pay: { min: 0, max: 0, period: "year", currency: "USD" },
          payText: "Salary Range: $0.00",
        }),
        posting({ via: "peopleadmin-page", payAmounts: [] }),
      ),
    ).toEqual([
      { type: "pay-wrong", shown: "$0/year", source: "not a plausible rate" },
    ]);
  });

  it("reads West Herr's base wage although the next sentence mentions a bonus", () => {
    expect(statedPayAmounts(WEST_HERR_CSR_PAGE_TEXT)).toEqual([16, 20]);
  });
});

describe("the rendered page", () => {
  const page = (
    posted: string,
    type: string,
    salary: { minValue: number; maxValue: number; unitText: string } | null,
  ) =>
    `<html><body><dl><dt>Pay</dt><dd>$30–$35 per hour</dd><dt>Employment type</dt><dd>${type}</dd><dt>Posted by employer</dt><dd>${posted}</dd></dl>${
      salary
        ? `<script type="application/ld+json">${JSON.stringify({
            "@type": "JobPosting",
            baseSalary: { value: salary },
          })}</script>`
        : ""
    }</body></html>`;

  it("catches the day-early date and the missing type Centivo showed (audit row 10)", () => {
    expect(
      renderedPageMismatches(page("October 4, 2026", "Not listed", null), {
        postedOn: "2026-10-05",
        employmentType: "full_time",
      }),
    ).toEqual([
      {
        field: "posted-date",
        rendered: "October 4, 2026",
        expected: "2026-10-05",
      },
      {
        field: "employment-type",
        rendered: "Not listed",
        expected: "full_time",
      },
    ]);
    expect(
      renderedPageMismatches(page("October 5, 2026", "Full Time", null), {
        postedOn: "2026-10-05",
        employmentType: "full_time",
      }),
    ).toEqual([]);
  });

  it("catches a JSON-LD salary no rate could be (West Herr, live 10/19)", () => {
    expect(
      renderedPageMismatches(
        page("August 23, 2024", "Not listed", {
          minValue: 62,
          maxValue: 353.2,
          unitText: "YEAR",
        }),
        { postedOn: null, employmentType: null },
      ),
    ).toEqual([
      {
        field: "structured-salary",
        rendered: "62–353.2 YEAR",
        expected: "no baseSalary, or a plausible one",
      },
    ]);
  });
});
