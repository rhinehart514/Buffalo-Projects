import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import type { CollectorFetchOptions } from "../../collectors/types";
import { createRobotsGuard } from "../../collectors/robots";
import type { NormalizedLocation } from "../../schema";
import { classifyJob, type ShownJob } from "../classify";
import {
  readSource,
  statedPayAmounts,
  type ObservedPosting,
  type SourceObservation,
} from "../sourceRead";

function place(city: string, display = `${city}, NY`): NormalizedLocation {
  return {
    original: display,
    display,
    address: null,
    city,
    region: "NY",
    postalCode: null,
    country: "US",
    workMode: "onsite",
    latitude: null,
    longitude: null,
  };
}

const CHECKED_ON = "2026-10-19";

const shown: ShownJob = {
  jobId: "acme:1",
  sourceId: "acme",
  employer: "Acme",
  title: "Machinist III - 3rd Shift",
  url: "https://acme.example/jobs/1",
  location: place("Buffalo"),
  employmentType: "full_time",
  postedAt: "2026-10-01",
  pay: { min: 24, max: 30, period: "hour", currency: "USD" },
  payText: "$24.00–$30.00 an hour",
  hasDescription: true,
};

const source: ObservedPosting = {
  via: "json-ld",
  titles: ["Machinist III - 3rd Shift"],
  location: place("Buffalo"),
  employmentType: "full_time",
  postedOn: "2026-10-02",
  payAmounts: [24, 30],
  descriptionChars: 4_000,
};

function at(posting: Partial<ObservedPosting>): SourceObservation {
  return {
    kind: "posting",
    posting: { ...source, ...posting },
    applyLinkBroken: false,
  };
}

function errorTypes(observation: SourceObservation, job = shown): string[] {
  const result = classifyJob(job, observation, CHECKED_ON);
  return result.verdict === "error"
    ? result.errors.map((error) => error.type)
    : [];
}

describe("classifyJob", () => {
  it("calls a job exact when every readable field matches, within a day or two", () => {
    const result = classifyJob(shown, at({}), CHECKED_ON);
    expect(result.verdict).toBe("exact");
    expect(result.verdict === "exact" && result.checked).toEqual([
      "open",
      "apply-link",
      "title",
      "location",
      "employment-type",
      "posted-date",
      "pay",
      "description",
    ]);
  });

  it("finds each kind of disagreement", () => {
    expect(errorTypes(at({ titles: ["Welder"] }))).toEqual(["title"]);
    expect(errorTypes(at({ location: place("Rochester") }))).toEqual([
      "location",
    ]);
    expect(errorTypes(at({ employmentType: "part_time" }))).toEqual([
      "employment-type",
    ]);
    expect(errorTypes(at({ postedOn: "2025-07-01" }))).toEqual(["posted-date"]);
    // A posting restamped with the check's date is not a dated error.
    expect(errorTypes(at({ postedOn: CHECKED_ON }))).toEqual([]);
    expect(errorTypes(at({ payAmounts: [31.6, 42.82] }))).toEqual([
      "pay-wrong",
    ]);
    expect(errorTypes(at({}), { ...shown, pay: null, payText: null })).toEqual([
      "pay-missing",
    ]);
    expect(errorTypes(at({}), { ...shown, hasDescription: false })).toEqual([
      "description-missing",
    ]);
  });

  it("flags pay the source does not state at all", () => {
    expect(errorTypes(at({ payAmounts: [] }))).toEqual(["pay-wrong"]);
    expect(
      errorTypes(at({ payAmounts: [] }), {
        ...shown,
        pay: null,
        payText: null,
      }),
    ).toEqual([]);
  });

  it("leaves fields the source does not state unchecked, never wrong", () => {
    const result = classifyJob(
      {
        ...shown,
        employmentType: "unknown",
        postedAt: null,
        pay: null,
        payText: null,
      },
      at({
        titles: [],
        location: null,
        employmentType: null,
        postedOn: null,
        payAmounts: null,
      }),
      CHECKED_ON,
    );
    expect(result).toMatchObject({
      verdict: "exact",
      checked: ["open", "apply-link", "description"],
    });
  });

  it("matches a title that adds or drops a prefix, or any title the page gives", () => {
    expect(
      errorTypes(
        at({ titles: ["Job Description - Machinist III - 3rd Shift"] }),
      ),
    ).toEqual([]);
    expect(
      errorTypes(
        at({
          titles: ["Machinist (budget title)", "Machinist III - 3rd Shift"],
        }),
      ),
    ).toEqual([]);
  });

  it("needs a long page before calling a missing description an error", () => {
    const page = { via: "page-text" as const, titles: [], location: null };
    const noDescription = { ...shown, hasDescription: false };
    expect(
      errorTypes(at({ ...page, descriptionChars: 600 }), noDescription),
    ).toEqual([]);
    expect(
      errorTypes(at({ ...page, descriptionChars: 3_000 }), noDescription),
    ).toEqual(["description-missing"]);
  });

  it("reports a closed posting and a broken apply link", () => {
    expect(
      errorTypes({
        kind: "closed",
        evidence: "http-404",
        detail: "The source answered HTTP 404.",
        applyLinkBroken: false,
      }),
    ).toEqual(["closed"]);
    expect(errorTypes({ ...at({}), applyLinkBroken: true })).toEqual([
      "apply-link",
    ]);
  });

  it("passes an unreadable source through as unverifiable, with its reason", () => {
    expect(
      classifyJob(
        shown,
        {
          kind: "unverifiable",
          reason: "js-only",
          detail: "The page serves 0 characters of text.",
        },
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "unverifiable", reason: "js-only" });
  });
});

describe("statedPayAmounts", () => {
  // Kaleida's surgeon postings state pay as "Strong Base $350,000-425,000".
  it("reads a base amount as pay", () => {
    expect(
      statedPayAmounts(
        "#### **Package**\n\n*   Strong Base $350,000-425,000\n",
      ),
    ).toEqual([350000, 425000]);
  });

  it("reads amounts next to pay words, including a heading above them", () => {
    expect(statedPayAmounts("HOURLY RANGE: $31.60 - $42.82")).toEqual([
      31.6, 42.82,
    ]);
    expect(statedPayAmounts("# **Salary Starting Rate:**\n\n$10.35\n")).toEqual(
      [10.35],
    );
  });

  it("ignores bonuses, benefits, and company figures", () => {
    expect(
      statedPayAmounts(
        "Earn a $1,000 sign-on bonus. Annual sales of $5.9 billion. $5,250 tuition reimbursement per year.",
      ),
    ).toEqual([]);
  });
});

// ━━━ Reading sources through a fake fetcher ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface FakePage {
  status: number;
  body: string;
  /** The URL that answers, after redirects. */
  finalUrl?: string;
}

function fetchOptions(pages: Map<string, FakePage>): CollectorFetchOptions {
  return {
    retries: 0,
    fetcher: async (url) => {
      const page = pages.get(url) ?? { status: 404, body: "" };
      const response = new Response(page.body, { status: page.status });
      return {
        ok: response.ok,
        status: response.status,
        url: page.finalUrl ?? url,
        headers: response.headers,
        body: response.body,
        text: () => response.text(),
      };
    },
  };
}

const LONG_TEXT = "Operate CNC machines and inspect parts. ".repeat(20);

function jsonLdPage(posting: string): string {
  return `<html><body><main><h1>Machinist</h1><p>${LONG_TEXT}</p></main><script type="application/ld+json">${posting}</script></body></html>`;
}

const WORKDAY_URL =
  "https://moog.wd5.myworkdayjobs.com/MOOG_External_Career_Site/job/Buffalo-NY/Machinist-III---3rd-Shift_R-26-18680-1";
const WORKDAY_API =
  "https://moog.wd5.myworkdayjobs.com/wday/cxs/moog/MOOG_External_Career_Site/job/Buffalo-NY/Machinist-III---3rd-Shift_R-26-18680-1";

describe("readSource", () => {
  it("reads a Workday posting through the collector's CXS endpoint", async () => {
    const observation = await readSource(
      { url: WORKDAY_URL, applicationUrl: WORKDAY_URL },
      fetchOptions(
        new Map([
          [
            WORKDAY_API,
            {
              status: 200,
              body: JSON.stringify({
                jobPostingInfo: {
                  title: "Machinist III - 3rd Shift",
                  location: "Buffalo, NY",
                  timeType: "Full time",
                  startDate: "2026-09-04",
                  jobDescription: `<p>${LONG_TEXT}</p><p>Pay range: $24.00 - $30.00 per hour</p>`,
                },
              }),
            },
          ],
        ]),
      ),
    );
    expect(observation).toMatchObject({
      kind: "posting",
      posting: {
        via: "workday-api",
        titles: ["Machinist III - 3rd Shift"],
        employmentType: "full_time",
        postedOn: "2026-09-04",
        payAmounts: [24, 30],
      },
    });
  });

  it("calls a Workday posting whose endpoint answers 404 closed", async () => {
    const observation = await readSource(
      { url: WORKDAY_URL, applicationUrl: WORKDAY_URL },
      fetchOptions(new Map()),
    );
    expect(observation).toMatchObject({ kind: "closed", evidence: "http-404" });
  });

  it("leaves a posting robots.txt disallows unverifiable, without reading it", async () => {
    const options = fetchOptions(
      new Map([
        [
          "https://moog.wd5.myworkdayjobs.com/robots.txt",
          { status: 200, body: "User-agent: *\nDisallow: /" },
        ],
      ]),
    );
    const observation = await readSource(
      { url: WORKDAY_URL, applicationUrl: WORKDAY_URL },
      { ...options, robots: createRobotsGuard({ fetcher: options.fetcher }) },
    );
    expect(observation).toMatchObject({
      kind: "unverifiable",
      reason: "robots-disallowed",
      detail: expect.stringContaining(
        "robots.txt on moog.wd5.myworkdayjobs.com disallows /wday/cxs/",
      ),
    });
  });

  it("calls a source blocked when its API refuses and its page is empty", async () => {
    const observation = await readSource(
      { url: WORKDAY_URL, applicationUrl: WORKDAY_URL },
      fetchOptions(
        new Map([
          [WORKDAY_API, { status: 403, body: "" }],
          [WORKDAY_URL, { status: 200, body: "<html><body></body></html>" }],
        ]),
      ),
    );
    expect(observation).toMatchObject({
      kind: "unverifiable",
      reason: "blocked",
    });
  });

  it("reads JSON-LD, and treats a placeholder salary range as no pay", async () => {
    const url = "https://careers.example.com/job/123/machinist/";
    const observation = await readSource(
      { url, applicationUrl: url },
      fetchOptions(
        new Map([
          [
            url,
            {
              status: 200,
              body: jsonLdPage(
                JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "JobPosting",
                  title: "Machinist",
                  datePosted: "2026-10-08",
                  employmentType: "FULL_TIME",
                  description: `<p>${LONG_TEXT}</p>`,
                  hiringOrganization: { name: "Acme" },
                  baseSalary: {
                    "@type": "MonetaryAmount",
                    currency: "USD",
                    value: {
                      "@type": "QuantitativeValue",
                      minValue: 1,
                      maxValue: 1000000,
                      unitText: "YEAR",
                    },
                  },
                  jobLocation: {
                    "@type": "Place",
                    address: {
                      addressLocality: "Buffalo",
                      addressRegion: "NY",
                    },
                  },
                }),
              ),
            },
          ],
        ]),
      ),
    );
    expect(observation).toMatchObject({
      kind: "posting",
      posting: {
        via: "json-ld",
        titles: ["Machinist"],
        employmentType: "full_time",
        postedOn: "2026-10-08",
        payAmounts: [],
      },
    });
  });

  it("does not read 'open until the position is filled' as closed", async () => {
    const url = "https://jobs.example.edu/postings/9";
    const closedUrl = "https://jobs.example.edu/postings/10";
    const read = (body: string, at: string) =>
      readSource(
        { url: at, applicationUrl: at },
        fetchOptions(new Map([[at, { status: 200, body }]])),
      );
    const open = await read(
      `<html><body><main><p>${LONG_TEXT} Review will continue until the position is filled.</p></main></body></html>`,
      url,
    );
    expect(open.kind).toBe("posting");
    const closed = await read(
      `<html><body><main><p>${LONG_TEXT} This position has been filled.</p></main></body></html>`,
      closedUrl,
    );
    expect(closed).toMatchObject({ kind: "closed", evidence: "closed-notice" });
  });

  it("calls a posting redirected up to its careers listing closed", async () => {
    const url = "https://careers.example.com/jobs/123";
    const observation = await readSource(
      { url, applicationUrl: url },
      fetchOptions(
        new Map([
          [
            url,
            {
              status: 200,
              body: `<html><body><main>${LONG_TEXT}</main></body></html>`,
              finalUrl: "https://careers.example.com/jobs",
            },
          ],
        ]),
      ),
    );
    expect(observation).toMatchObject({
      kind: "closed",
      evidence: "redirected-to-listing",
    });
  });

  it("separates a broken apply link from a closed posting", async () => {
    const url = "https://careers.example.com/jobs/123";
    const apply = "https://apply.example.com/123";
    const observation = await readSource(
      { url, applicationUrl: apply },
      fetchOptions(
        new Map([
          [
            url,
            {
              status: 200,
              body: `<html><body><main>${LONG_TEXT}</main></body></html>`,
            },
          ],
        ]),
      ),
    );
    expect(observation).toMatchObject({
      kind: "posting",
      applyLinkBroken: true,
    });
  });

  it("calls a page that renders in the browser js-only", async () => {
    const url = "https://jobs.example.com/abc";
    const observation = await readSource(
      { url, applicationUrl: url },
      fetchOptions(
        new Map([
          [
            url,
            {
              status: 200,
              body: '<html><body><div id="root"></div></body></html>',
            },
          ],
        ]),
      ),
    );
    expect(observation).toMatchObject({
      kind: "unverifiable",
      reason: "js-only",
    });
  });
});
