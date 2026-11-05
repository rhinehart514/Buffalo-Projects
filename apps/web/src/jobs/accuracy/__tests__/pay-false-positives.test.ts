import "@/jobs/collectors/testRobots";

import { type JobPay } from "@buffalo/schema";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Two `pay-wrong` errors the 2026-10-19 `jobs:audit` run flagged that the
 * live sources show were the auditor's own: West Herr's "Base Wage:
 * $62,353.20- $62,400.00" read as no pay because the bonus field after it
 * has no period between them, and Motive's three Greenhouse location bands
 * read as the first band only. Fixtures are the pages as captured that day.
 */

import type { CollectorFetchOptions } from "../../collectors/types";
import type { NormalizedLocation } from "../../schema";
import { classifyJob, type ShownJob } from "../classify";
import type { JobAuditResult } from "../schema";
import { readSource, type SourceObservation } from "../sourceRead";

import { buildAccuracyReport, sourceIssueBodies } from "@/reports/jobsAccuracy";

const CHECKED_ON = "2026-10-19";
const fixtures = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "__fixtures__",
);
const fixture = (name: string) => readFileSync(join(fixtures, name), "utf8");

const WEST_HERR_URL = "https://westherrjobs.com/position/parts-manager/";
const MOTIVE_URL = "https://job-boards.greenhouse.io/gomotive/jobs/8859354002";
const MOTIVE_API =
  "https://boards-api.greenhouse.io/v1/boards/gomotive/jobs/8859354002?content=true";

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

const NOWHERE: NormalizedLocation = {
  original: null,
  display: null,
  address: null,
  city: null,
  region: null,
  postalCode: null,
  country: "US",
  workMode: "unknown",
  latitude: null,
  longitude: null,
};

function yearly(min: number, max: number): JobPay {
  return { min, max, period: "year", currency: "USD" };
}

function shown(job: Partial<ShownJob>): ShownJob {
  return {
    jobId: "job",
    sourceId: "source",
    employer: null,
    title: null,
    url: null,
    location: NOWHERE,
    employmentType: "unknown",
    postedAt: null,
    pay: null,
    payText: null,
    hasDescription: true,
    ...job,
  };
}

function payErrors(job: ShownJob, observation: SourceObservation) {
  const result = classifyJob(job, observation, CHECKED_ON);
  return result.verdict === "error"
    ? result.errors.filter((error) => error.type.startsWith("pay"))
    : [];
}

const westHerr = () =>
  readSource(
    { url: WEST_HERR_URL, applicationUrl: WEST_HERR_URL },
    fetchOptions(
      new Map([
        [WEST_HERR_URL, fixture("west-herr-parts-manager-2026-10-19.html")],
      ]),
    ),
  );

const motive = () =>
  readSource(
    { url: MOTIVE_URL, applicationUrl: MOTIVE_URL },
    fetchOptions(
      new Map([
        [MOTIVE_API, fixture("greenhouse-motive-gtm-ops-2026-10-19.json")],
      ]),
    ),
  );

describe("West Herr Parts Manager: base wage beside a commission range", () => {
  it("reads the base wage and not the bonus/commission range", async () => {
    await expect(westHerr()).resolves.toMatchObject({
      kind: "posting",
      posting: { via: "page-text", payAmounts: [62_353.2, 62_400] },
    });
  });

  it("passes the base wage the site shows and flags the commission range", async () => {
    const observation = await westHerr();
    expect(
      payErrors(shown({ pay: yearly(62_353.2, 62_400) }), observation),
    ).toEqual([]);
    expect(
      payErrors(shown({ pay: yearly(70_000, 150_000) }), observation),
    ).toEqual([
      {
        type: "pay-wrong",
        shown: "$70,000-$150,000/year",
        source: "$62,353.2, $62,400",
      },
    ]);
  });
});

describe("Motive GTM Operations: one Greenhouse band per location", () => {
  it("reads all three bands", async () => {
    await expect(motive()).resolves.toMatchObject({
      kind: "posting",
      posting: {
        via: "greenhouse-api",
        payBands: [
          { low: 206_000, high: 258_000 },
          { low: 198_000, high: 247_000 },
          { low: 179_000, high: 224_000 },
        ],
      },
    });
  });

  it("passes the span across bands, and any one band", async () => {
    const observation = await motive();
    for (const [min, max] of [
      [179_000, 258_000],
      [206_000, 258_000],
      [198_000, 247_000],
      [179_000, 224_000],
    ] as const) {
      expect(payErrors(shown({ pay: yearly(min, max) }), observation)).toEqual(
        [],
      );
    }
  });

  it("still flags a range that is neither a band nor the span", async () => {
    const observation = await motive();
    for (const [min, max] of [
      [198_000, 224_000],
      [150_000, 258_000],
    ] as const) {
      expect(
        payErrors(shown({ pay: yearly(min, max) }), observation),
      ).toMatchObject([{ type: "pay-wrong" }]);
    }
  });
});

describe("GitHub issue blocks", () => {
  it("are printed only for sources with errors that survive classification", async () => {
    const results: JobAuditResult[] = [
      classifyJob(
        shown({
          jobId: "west-herr-automotive-group-westherrjobs-com:5536",
          sourceId: "west-herr-automotive-group-westherrjobs-com",
          title: "Parts Manager",
          url: WEST_HERR_URL,
          pay: yearly(62_353.2, 62_400),
        }),
        await westHerr(),
        CHECKED_ON,
      ),
      classifyJob(
        shown({
          jobId: "43north-jobs-43north-org-jobs:8859354002",
          sourceId: "43north-jobs-43north-org-jobs",
          title: "Senior Manager, GTM Operations",
          url: MOTIVE_URL,
          postedAt: "2026-10-08T14:00:00.000Z",
          pay: yearly(179_000, 258_000),
        }),
        await motive(),
        CHECKED_ON,
      ),
      {
        jobId: "acme:1",
        sourceId: "acme",
        employer: "Acme",
        title: "Machinist",
        url: "https://acme.example/1",
        verdict: "error",
        checked: ["open"],
        errors: [{ type: "closed", shown: "listed as open", source: "404" }],
      },
    ];
    expect(results.map((result) => result.verdict)).toEqual([
      "exact",
      "exact",
      "error",
    ]);
    const report = buildAccuracyReport({
      week: "2026-W43",
      checkedOn: CHECKED_ON,
      method: "automated",
      methodNote: "test",
      snapshotGeneratedAt: "2026-10-19T11:00:00.000Z",
      seed: "2026-W43",
      rule: "test rule",
      population: 3,
      results,
      previous: null,
    });
    expect(sourceIssueBodies(report).map((issue) => issue.sourceId)).toEqual([
      "acme",
    ]);
  });
});
