// @vitest-environment jsdom
import "@/lib/http/testRobots";

import { z } from "zod";
import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";
import { fetchTextWithStatus } from "@/lib/http/collectionTransport";
import type { CollectorError } from "@/lib/http/collectionTransport";
import { collectGreenhouseJobsResult } from "../greenhouse";
import {
  collectJsonLdJobsResult,
  extractJsonLdJobPostingsWithEvidence,
} from "../jsonld";
import { collectLeverJobsResult } from "../lever";
import {
  collectConsiderJobsResult,
  considerScanCompleteness,
  dayforceStatedPay,
} from "../consider";
import { collectWorkdayJobsResult } from "../workday";
import { mayBeWnyListing } from "@/places/geography";
import {
  greenhousePage,
  jsonLdHtml,
  leverPage,
  workdayDetail,
  workdaySearchPage,
} from "./fixtures";

function jsonResponse(value: unknown, contentLength?: number) {
  const body = JSON.stringify(value);
  const length = contentLength ?? new TextEncoder().encode(body).byteLength;
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length" ? String(length) : null,
    },
    text: async () => body,
  };
}

function htmlResponse(value: string) {
  const length = new TextEncoder().encode(value).byteLength;
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length" ? String(length) : null,
    },
    text: async () => value,
  };
}

describe("public jobs collectors", () => {
  const approvedFetchPolicy = {
    allowedHosts: ["careers.example.test"] as const,
    allowedHostRelation: "exact" as const,
  };

  it("reads a challenged Workday board from its sitemap and each posting's detail, never the search", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const board = "https://careers.example.test/en-US/External_Career_Site";
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${board}/job/Buffalo-NY/Digital-Product-Analyst_R-39258</loc></url>
  <url><loc>${board}/job/Wilmington-DE/Teller_R-1</loc></url>
  <url><loc>${board}/job/Hybrid-Career/Data-Engineer_R-2</loc></url>
</urlset>`;
    const fetcher: CollectorFetcher = async (url, init) => {
      calls.push({ url, init });
      return url.endsWith("/siteMap.xml")
        ? htmlResponse(sitemap)
        : jsonResponse(workdayDetail);
    };

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "External_Career_Site",
        sourceId: "example-workday",
        organization: "Example Employer",
        discovery: "sitemap",
      },
      { fetcher },
    );

    expect(calls.some((call) => call.init?.method === "POST")).toBe(false);
    expect(calls.map((call) => call.url)).toEqual([
      `${board}/siteMap.xml`,
      "https://careers.example.test/wday/cxs/example/External_Career_Site/job/Buffalo-NY/Digital-Product-Analyst_R-39258",
      "https://careers.example.test/wday/cxs/example/External_Career_Site/job/Hybrid-Career/Data-Engineer_R-2",
    ]);
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]).toMatchObject({
      externalId: "R-39258",
      title: "Digital Product Analyst",
      location: "Buffalo, NY",
    });
    // A sitemap need not list every opening: partial, so none are taken as closed.
    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
    expect(result.evidence?.outOfScopeCount).toBe(1);
  });

  it("collects Workday CXS pages and details with bounded POST pagination", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher: CollectorFetcher = async (url, init) => {
      calls.push({ url, init });
      if (init?.method === "POST") {
        return jsonResponse(workdaySearchPage);
      }
      return jsonResponse(workdayDetail);
    };

    const jobs = (
      await collectWorkdayJobsResult(
        {
          host: "https://careers.example.test",
          tenant: "example",
          board: "External_Career_Site",
          sourceId: "example-workday",
          organization: "Example Employer",
          pageSize: 1,
          maxPages: 2,
          includeDetails: true,
        },
        { fetcher },
      )
    ).jobs;

    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(
      "https://careers.example.test/wday/cxs/example/External_Career_Site/jobs",
    );
    // fetch's default Accept-Language "*" gets an HTTP 500 from some tenants.
    for (const call of calls) {
      expect(call.init?.headers).toMatchObject({
        "User-Agent": "BuffaloProjectsJobsCollector/1.0",
        "Accept-Language": "en-US",
      });
    }
    expect(JSON.parse(String(calls[0]?.init?.body))).toMatchObject({
      appliedFacets: {},
      limit: 1,
      offset: 0,
      searchText: "",
    });
    expect(jobs[0]).toMatchObject({
      externalId: "R-39258",
      title: "Digital Product Analyst",
      url: [
        "https://careers.example.test/en-US/External_Career_Site/job/",
        "Buffalo-NY/Digital-Product-Analyst_R-39258",
      ].join(""),
      applicationUrl: [
        "https://careers.example.test/en-US/External_Career_Site/job/",
        "Buffalo-NY/Digital-Product-Analyst_R-39258",
      ].join(""),
      location: "Buffalo, NY",
      pay: "$70,000 - $82,000 annual",
      deadline: "2026-08-31",
    });
  });

  it("collects a Greenhouse board in one request with numeric IDs and canonical hosted URLs", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return jsonResponse(greenhousePage);
    };

    const result = await collectGreenhouseJobsResult(
      {
        boardToken: "example",
        sourceId: "example-greenhouse",
        organization: "Example Media",
      },
      { fetcher },
    );
    const jobs = result.jobs;

    // The board API ignores `page` and returns every job with meta.total.
    expect(calls).toEqual([
      "https://boards-api.greenhouse.io/v1/boards/example/jobs?content=true",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({
      externalId: "4761903007",
      applicationUrl:
        "https://job-boards.greenhouse.io/example/jobs/4761903007",
    });
    expect(jobs[1]).toMatchObject({
      externalId: "4761903008",
      opportunityKind: "internship",
      location: "Remote - New York, NY",
    });
  });

  it("marks a Greenhouse board partial when rows fall short of meta.total", async () => {
    const fetcher: CollectorFetcher = async () =>
      jsonResponse({ ...greenhousePage, meta: { total: 3 } });

    const result = await collectGreenhouseJobsResult(
      { boardToken: "example", organization: "Example Media" },
      { fetcher },
    );

    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
  });

  it("collects Lever skip/limit pages without using applyUrl as the canonical URL", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return url.includes("skip=2")
        ? jsonResponse([])
        : jsonResponse(leverPage);
    };

    const jobs = (
      await collectLeverJobsResult(
        {
          companySlug: "example",
          sourceId: "example-lever",
          organization: "Example Company",
          pageSize: 2,
          maxPages: 2,
        },
        { fetcher },
      )
    ).jobs;

    expect(calls).toHaveLength(2);
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({
      externalId: "4961d0fe-1a29-44bd-83d3-acf84c39664d",
      opportunityKind: "contract",
      employmentType: "contract",
      workMode: "remote",
      applicationUrl:
        "https://jobs.lever.co/example/4961d0fe-1a29-44bd-83d3-acf84c39664d",
    });
    expect(jobs[0]?.applicationUrl).not.toContain("/apply");
  });

  it("reads Lever's salary range before its fine print", async () => {
    const posting = {
      ...leverPage[0],
      salaryDescription: "Pay depends on experience and location.",
    };
    const paid = async (salaryRange: {
      min: number;
      max: number;
      currency?: string;
      interval: string;
    }) => {
      const { jobs } = await collectLeverJobsResult(
        {
          companySlug: "example",
          sourceId: "example-lever",
          organization: "Example Company",
        },
        { fetcher: async () => jsonResponse([{ ...posting, salaryRange }]) },
      );
      return jobs[0]?.pay;
    };
    expect(
      await paid({
        min: 27,
        max: 32,
        currency: "USD",
        interval: "per-hour-wage",
      }),
    ).toEqual({
      min: 27,
      max: 32,
      currency: "USD",
      period: "hour",
      provenance: "disclosed",
    });
    // A one-time payment names no rate.
    expect(await paid({ min: 500, max: 500, interval: "one-time" })).toBe(
      posting.salaryDescription,
    );
  });

  it("reads pay from a Dayforce page's own fields", () => {
    const page = (fields: {
      PayType: string;
      HiringRate?: number;
      HiringMinRate?: number;
      HiringMaxRate?: number;
    }) =>
      `<script id="__NEXT_DATA__" type="application/json">{"jobPostingAttributes":${JSON.stringify(
        Object.entries(fields).map(([name, value]) => ({ name, value })),
      )},"id":1}</script>`;
    // ACV Auctions reqs 41456, 40183 and 41390, read 2026-12-21.
    expect(
      dayforceStatedPay(
        page({
          PayType: "Salary",
          HiringMinRate: 115000,
          HiringMaxRate: 150000,
        }),
      ),
    ).toMatchObject({ min: 115000, max: 150000, period: "year" });
    expect(
      dayforceStatedPay(page({ PayType: "Hourly", HiringRate: 21 })),
    ).toMatchObject({ amount: 21, period: "hour" });
    expect(
      dayforceStatedPay(page({ PayType: "Hourly", HiringMinRate: 22.6 })),
    ).toMatchObject({ min: 22.6, max: null, period: "hour" });
    expect(dayforceStatedPay(page({ PayType: "Hourly" }))).toBeNull();
    expect(dayforceStatedPay("<html></html>")).toBeNull();
  });

  it.each(["TEMPORARY", "SEASONAL"])(
    "keeps %s employer postings in temporary opportunities",
    (employmentType) => {
      const html = `<script type="application/ld+json">${JSON.stringify({
        "@type": "JobPosting",
        title: "Seasonal operations assistant",
        description: "Support the Buffalo office during its busy season.",
        url: "https://careers.example.test/jobs/seasonal-assistant",
        employmentType,
        hiringOrganization: { name: "Example Company" },
      })}</script>`;
      const result = extractJsonLdJobPostingsWithEvidence(
        html,
        "https://careers.example.test/jobs/seasonal-assistant",
        {
          source: {
            sourceId: "example-jsonld",
            organization: "Example Company",
            sourceUrl: "https://careers.example.test/jobs",
            sourceTier: "canonical-employer",
            sector: "education",
          },
        },
      );
      expect(result.jobs).toHaveLength(1);
      expect(result.jobs[0]?.opportunityKind).toBe("temporary");
    },
  );

  it("extracts generic JobPosting JSON-LD without inventing missing fields", async () => {
    const source = {
      sourceId: "example-jsonld",
      organization: null,
      sourceUrl: "https://careers.example.test/jobs",
      sourceTier: "canonical-employer" as const,
      sector: "education" as const,
    };
    const extracted = extractJsonLdJobPostingsWithEvidence(
      jsonLdHtml,
      "https://careers.example.test/jobs/research-coordinator-R-7788",
      { source },
    ).jobs;

    expect(extracted).toHaveLength(1);
    expect(extracted[0]).toMatchObject({
      externalId: "R-7788",
      employer: "Example Research Institute",
      url: "https://careers.example.test/jobs/research-coordinator-R-7788",
      applicationUrl:
        "https://careers.example.test/jobs/research-coordinator-R-7788",
      workMode: "remote",
      postedAt: "2026-08-09",
      deadline: "2026-09-01",
    });
    expect(extracted[0]?.pay).toMatchObject({
      min: 60000,
      max: 72000,
      currency: "USD",
      period: "year",
      provenance: "disclosed",
    });
    expect(extracted[0]?.location).toMatchObject({ country: "US" });

    const jobs = (
      await collectJsonLdJobsResult(
        {
          url: "https://careers.example.test/jobs/research-coordinator-R-7788",
          source,
        },
        { fetcher: async () => htmlResponse(jsonLdHtml) },
      )
    ).jobs;
    expect(jobs).toHaveLength(1);
  });

  it("drops javascript URLs from JSON-LD job and image fields", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      identifier: "unsafe-1",
      title: "Unsafe link example",
      url: "javascript:alert(1)",
      image: "javascript:alert(2)",
      hiringOrganization: { name: "Example Employer" },
    })}</script>`;

    const [posting] = extractJsonLdJobPostingsWithEvidence(
      html,
      "https://careers.example.test/jobs",
      { organization: "Example Employer" },
    ).jobs;

    expect(posting).toMatchObject({
      url: null,
      applicationUrl: null,
      image: null,
    });
  });

  it("quarantines a mismatched JSON-LD employer unless an explicit alias matches", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      identifier: "employer-1",
      title: "Employer check",
      url: "https://careers.example.test/jobs/employer-1",
      hiringOrganization: { name: "Embedded Alias LLC" },
    })}</script>`;

    expect(
      () =>
        extractJsonLdJobPostingsWithEvidence(
          html,
          "https://careers.example.test/jobs",
          {
            organization: "Configured Employer",
          },
        ).jobs,
    ).toThrow(/does not match configured organization/);

    expect(
      extractJsonLdJobPostingsWithEvidence(
        html,
        "https://careers.example.test/jobs",
        {
          organization: "Configured Employer",
          organizationAliases: ["Embedded Alias LLC"],
        },
      ).jobs,
    ).toHaveLength(1);
  });

  it("reads iCIMS's blank-organization placeholder as no stated employer", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      identifier: "employer-2",
      title: "Blank employer",
      url: "https://careers.example.test/jobs/employer-2",
      hiringOrganization: { name: "UNAVAILABLE" },
    })}</script>`;

    const [posting] = extractJsonLdJobPostingsWithEvidence(
      html,
      "https://careers.example.test/jobs",
      { organization: "Configured Employer" },
    ).jobs;

    expect(posting?.employer).toBeNull();
  });

  it("bounds JSON-LD traversal depth iteratively", () => {
    const nested: Record<string, unknown> = {
      "@type": "JobPosting",
      title: "Too deep",
      url: "https://careers.example.test/jobs/deep",
      hiringOrganization: { name: "Example Employer" },
    };
    let value: Record<string, unknown> = nested;
    for (let index = 0; index < 100; index += 1) {
      value = { nested: value };
    }

    const html = `<script type="application/ld+json">${JSON.stringify(
      value,
    )}</script>`;
    expect(
      extractJsonLdJobPostingsWithEvidence(
        html,
        "https://careers.example.test/jobs",
        {
          maxDepth: 16,
        },
      ).jobs,
    ).toHaveLength(0);
  });

  it("reports detail failures as partial evidence instead of healthy results", async () => {
    const fetcher: CollectorFetcher = async (url, init) => {
      if (init?.method === "POST") {
        return jsonResponse(workdaySearchPage);
      }
      return {
        ok: false,
        status: 503,
        headers: { get: () => null },
        text: async () => "temporarily unavailable",
      };
    };

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "External_Career_Site",
        pageSize: 1,
        maxPages: 1,
        includeDetails: true,
      },
      { fetcher, retryDelayMs: 0 },
    );

    expect(result.jobs).toHaveLength(1);
    expect(result).toMatchObject({
      status: "partial",
      partial: true,
      pagesFetched: 1,
      httpStatus: 200,
    });
    expect(result.detailFailures).toHaveLength(1);
    expect(result.detailFailures[0]).toMatchObject({
      code: "http",
      httpStatus: 503,
      externalId: "R-39258",
    });
  });

  it.each([404, 410])(
    "drops a job whose detail answers %i and keeps the scan complete",
    async (status) => {
      const fetcher: CollectorFetcher = async (_url, init) =>
        init?.method === "POST"
          ? jsonResponse(workdaySearchPage)
          : {
              ok: false,
              status,
              headers: { get: () => null },
              text: async () => "not found",
            };

      const result = await collectWorkdayJobsResult(
        {
          host: "https://careers.example.test",
          tenant: "example",
          board: "External_Career_Site",
          pageSize: 1,
          maxPages: 1,
          includeDetails: true,
        },
        { fetcher, retryDelayMs: 0 },
      );

      expect(result.jobs).toEqual([]);
      expect(result).toMatchObject({ status: "complete", partial: false });
      expect(result.detailFailures).toEqual([]);
      expect(result.goneDetails).toEqual([
        expect.objectContaining({ httpStatus: status, externalId: "R-39258" }),
      ]);
    },
  );

  it("uses the first real place when Workday's primary location is a work arrangement", async () => {
    const fetcher: CollectorFetcher = async (_url, init) =>
      init?.method === "POST"
        ? jsonResponse({
            total: 1,
            jobPostings: [
              {
                title: "Claims Adjudicator",
                externalPath: "/job/Hybrid-Career/Claims-Adjudicator_R0012587",
                bulletFields: ["R0012587"],
                locationsText: "3 Locations",
              },
            ],
          })
        : jsonResponse({
            jobPostingInfo: {
              title: "Claims Adjudicator",
              jobReqId: "R0012587",
              location: "Hybrid Career",
              additionalLocations: [
                "Buffalo, NY (14221)",
                "Nova Healthcare Administrators, Inc.",
              ],
            },
          });

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "External",
        sourceId: "example-workday",
        organization: "Example Employer",
      },
      { fetcher },
    );

    expect(result.jobs[0]).toMatchObject({
      location: "Buffalo, NY (14221)",
      workMode: "hybrid",
    });
  });

  it("reads a tenant's building name as the address it stands for", async () => {
    const fetcher: CollectorFetcher = async (_url, init) =>
      init?.method === "POST"
        ? jsonResponse({
            total: 2,
            jobPostings: [
              { title: "Nurse", externalPath: "/job/Hospital/Nurse_R-1" },
              {
                title: "Pharmacist",
                externalPath: "/job/Satellite/Pharmacist_R-2",
              },
            ],
          })
        : jsonResponse({
            jobPostingInfo: _url.includes("Nurse")
              ? { title: "Nurse", location: "Hospital" }
              : { title: "Pharmacist", location: "Satellite: Amherst Center" },
          });

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "External",
        sourceId: "example-workday",
        organization: "Example Employer",
        siteLocations: { Hospital: "Elm & Carlton Streets, Buffalo, NY 14263" },
      },
      { fetcher },
    );

    expect(result.jobs.map((job) => job.location)).toEqual([
      "Elm & Carlton Streets, Buffalo, NY 14263",
      "Satellite: Amherst Center",
    ]);
  });

  it("places a posting open at several offices at its WNY office", async () => {
    const fetcher: CollectorFetcher = async (_url, init) =>
      init?.method === "POST"
        ? jsonResponse({
            total: 1,
            jobPostings: [
              {
                title: "Senior Process Analyst",
                externalPath:
                  "/job/Fredericksburg-VA/Senior-Process-Analyst_R0066159",
                locationsText: "10 Locations",
              },
            ],
          })
        : jsonResponse({
            jobPostingInfo: {
              title: "Senior Process Analyst",
              location: "Fredericksburg, VA",
              additionalLocations: [
                "Akron, OH",
                "Getzville, NY",
                "Bethesda, MD",
              ],
            },
          });

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "External",
        sourceId: "example-workday",
        organization: "Example Employer",
      },
      { fetcher },
    );

    expect(result.jobs.map((job) => job.location)).toEqual(["Getzville, NY"]);
  });

  it("scopes store-named listings by the address each store stands for", async () => {
    const detailUrls: string[] = [];
    const fetcher: CollectorFetcher = async (url, init) => {
      if (init?.method === "POST") {
        return jsonResponse({
          total: 3,
          jobPostings: [
            ["Transit Road", "Cashier_R1"],
            ["Pittsford", "Cashier_R2"],
            ["2 Locations", "Cook_R3"],
          ].map(([locationsText, slug]) => ({
            title: slug?.split("_")[0],
            externalPath: `/job/x/${slug}`,
            locationsText,
          })),
        });
      }
      detailUrls.push(url);
      return jsonResponse({
        jobPostingInfo: url.endsWith("Cook_R3")
          ? {
              title: "Cook",
              location: "Pittsford",
              additionalLocations: ["Transit Road"],
            }
          : { title: "Cashier", location: "Transit Road" },
      });
    };

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "Stores",
        sourceId: "example-workday",
        organization: "Example Grocer",
        siteLocations: {
          "Transit Road": "8270 Transit Road, Williamsville, NY 14221",
        },
        listingInScope: mayBeWnyListing,
      },
      { fetcher },
    );

    // An unmapped store is skipped before its detail is fetched; a
    // multi-store posting is fetched and placed at its WNY store.
    expect(detailUrls.map((url) => url.split("/").at(-1))).toEqual([
      "Cashier_R1",
      "Cook_R3",
    ]);
    expect(result.evidence).toMatchObject({ outOfScopeCount: 1 });
    expect(result.jobs.map((job) => job.location)).toEqual([
      "8270 Transit Road, Williamsville, NY 14221",
      "8270 Transit Road, Williamsville, NY 14221",
    ]);
  });

  it("identifies Workday postings by a REQ_ number listed after the site name", async () => {
    const fetcher: CollectorFetcher = async (_url, init) => {
      const { offset } = z
        .object({ offset: z.number() })
        .parse(JSON.parse(String(init?.body)));
      return jsonResponse({
        total: 2,
        jobPostings:
          offset === 0
            ? ["REQ_101", "REQ_102"].map((id) => ({
                title: `Nurse ${id}`,
                externalPath: `/job/North-Campus/Nurse_${id}`,
                bulletFields: ["North Campus", "14020", id, "Batavia"],
                locationsText: "North Campus",
              }))
            : [],
      });
    };

    const result = await collectWorkdayJobsResult(
      {
        host: "https://careers.example.test",
        tenant: "example",
        board: "External",
        sourceId: "example-workday",
        organization: "Example Employer",
        includeDetails: false,
      },
      { fetcher },
    );

    expect(result.jobs.map((job) => job.externalId)).toEqual([
      "REQ_101",
      "REQ_102",
    ]);
  });

  it("keeps the first Workday total when later pages report zero", async () => {
    const row = (id: number) => ({
      title: `Analyst ${id}`,
      externalPath: `/job/Buffalo-NY/Analyst_R-${id}`,
      bulletFields: [`R-${id}`],
      locationsText: "Buffalo, NY",
    });
    const fetcher: CollectorFetcher = async (_url, init) => {
      const { offset } = z
        .object({ offset: z.number() })
        .parse(JSON.parse(String(init?.body)));
      return jsonResponse({
        total: offset === 0 ? 3 : 0,
        jobPostings: [row(offset), row(offset + 1)].filter(
          (posting) => Number(posting.bulletFields[0]?.slice(2)) < 3,
        ),
      });
    };
    const config = {
      host: "https://careers.example.test",
      tenant: "example",
      board: "External",
      sourceId: "example-workday",
      organization: "Example Employer",
      pageSize: 2,
      includeDetails: false,
    };

    const result = await collectWorkdayJobsResult(
      { ...config, maxPages: 5 },
      { fetcher },
    );
    expect(result.jobs).toHaveLength(3);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 3, outOfScopeCount: 0 });

    const bounded = await collectWorkdayJobsResult(
      { ...config, maxPages: 1 },
      { fetcher },
    );
    expect(bounded).toMatchObject({ status: "partial", truncated: true });
    expect(bounded.failures[0]?.message).toContain("stopped at 2 of 3");

    const scoped = await collectWorkdayJobsResult(
      {
        ...config,
        maxPages: 5,
        listingInScope: (text) => text !== "Buffalo, NY",
      },
      { fetcher },
    );
    expect(scoped.jobs).toHaveLength(0);
    expect(scoped.status).toBe("complete");
    expect(scoped.evidence).toEqual({ sourceTotal: 3, outOfScopeCount: 3 });
  });

  it("establishes the board session before collecting Consider jobs", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher: CollectorFetcher = async (url, init) => {
      calls.push({ url, init });
      if (url === "https://jobs.43north.org/jobs") {
        const html = `<script>window.serverInitialData = ${JSON.stringify({
          csrfToken: "csrf-from-board",
        })};</script>`;
        const response = htmlResponse(html);
        return {
          ...response,
          headers: {
            get: (name: string) => {
              if (name.toLowerCase() === "set-cookie") {
                return "session=board-session; Path=/, session.sig=board-signature; Path=/";
              }
              return response.headers.get(name);
            },
          },
        };
      }
      return jsonResponse({
        total: 1,
        jobs: [
          {
            applicationWindow: { status: "accepting" },
            applyUrl: "https://jobs.ashbyhq.com/example/job-1",
            companyName: "Example Portfolio Company",
            jobId: "job-1",
            jobTypes: [{ label: "Full-time" }],
            locations: ["Buffalo, New York, United States"],
            timeStamp: "2026-08-20T12:00:00.000Z",
            title: "Software Engineer",
            url: "https://jobs.ashbyhq.com/example/job-1",
          },
        ],
        meta: { size: 1 },
      });
    };

    const result = await collectConsiderJobsResult(
      { now: new Date("2026-08-21T00:00:00Z") },
      { fetcher },
    );

    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("https://jobs.43north.org/jobs");
    expect(calls[1]?.url).toBe(
      "https://jobs.43north.org/api-boards/search-jobs/",
    );
    expect(calls[1]?.init?.headers).toMatchObject({
      Cookie: "session=board-session; session.sig=board-signature",
      "X-CSRF-Token": "csrf-from-board",
    });
    expect(result.jobs).toHaveLength(1);
    expect(result.evidence).toMatchObject({
      sourceTotal: 1,
      acceptingCount: 1,
    });
  });

  it("keeps only Consider salaries the board flags as employer-posted", async () => {
    const salary = (
      minValue: number,
      maxValue: number,
      isOriginal: boolean | undefined,
    ) => ({
      period: { label: "Year", value: "year" },
      minValue,
      maxValue,
      currency: { label: "USD", value: "USD" },
      isOriginal,
    });
    const row = (jobId: string, pay: ReturnType<typeof salary>) => ({
      applicationWindow: { status: "accepting" },
      applyUrl: `https://jobs.ashbyhq.com/example/${jobId}`,
      companyName: "Example Portfolio Company",
      jobId,
      locations: ["Buffalo, New York, United States"],
      salary: pay,
      title: "Associate Product Engineer",
      url: `https://jobs.ashbyhq.com/example/${jobId}`,
    });
    const fetcher: CollectorFetcher = async (url) => {
      if (url === "https://jobs.43north.org/jobs") {
        const response = htmlResponse(
          '<script>window.serverInitialData = {"csrfToken":"csrf"};</script>',
        );
        return {
          ...response,
          headers: {
            get: (name: string) =>
              name.toLowerCase() === "set-cookie"
                ? "session=value; Path=/"
                : response.headers.get(name),
          },
        };
      }
      return jsonResponse({
        total: 3,
        jobs: [
          row("estimated", salary(90000, 220000, false)),
          row("posted", salary(90000, 130000, true)),
          row("unflagged", salary(95000, 140000, undefined)),
        ],
        meta: { size: 3 },
      });
    };

    const result = await collectConsiderJobsResult({}, { fetcher });

    expect(result.jobs.map((job) => [job.externalId, job.pay])).toEqual([
      ["estimated", null],
      [
        "posted",
        expect.objectContaining({
          min: 90000,
          max: 130000,
          period: "year",
          provenance: "disclosed",
        }),
      ],
      ["unflagged", null],
    ]);
  });

  it("marks a listing whose application window closed as expired", async () => {
    const row = (jobId: string, status: string) => ({
      applicationWindow: { status },
      applyUrl: `https://jobs.ashbyhq.com/example/${jobId}`,
      companyName: "Example Portfolio Company",
      jobId,
      locations: ["Buffalo, New York, United States"],
      title: "Software Engineer",
      url: `https://jobs.ashbyhq.com/example/${jobId}`,
    });
    const fetcher: CollectorFetcher = async (url) => {
      if (url === "https://jobs.43north.org/jobs") {
        const response = htmlResponse(
          '<script>window.serverInitialData = {"csrfToken":"csrf"};</script>',
        );
        return {
          ...response,
          headers: {
            get: (name: string) =>
              name.toLowerCase() === "set-cookie"
                ? "session=value; Path=/"
                : response.headers.get(name),
          },
        };
      }
      return jsonResponse({
        total: 2,
        jobs: [row("open", "accepting"), row("shut", "closed")],
        meta: { size: 2 },
      });
    };

    const result = await collectConsiderJobsResult({}, { fetcher });

    expect(result.jobs.map((job) => [job.externalId, job.freshness])).toEqual([
      ["open", "unknown"],
      ["shut", "expired"],
    ]);
  });

  it("keeps a board complete when host policy excludes one listing", async () => {
    const row = (jobId: string, applyUrl: string) => ({
      applicationWindow: { status: "accepting" },
      applyUrl,
      companyName: "Example Portfolio Company",
      jobId,
      jobTypes: [{ label: "Full-time" }],
      locations: ["Buffalo, New York, United States"],
      timeStamp: "2026-08-20T12:00:00.000Z",
      title: "Software Engineer",
      url: applyUrl,
    });
    const fetcher: CollectorFetcher = async (url) => {
      if (url === "https://jobs.43north.org/jobs") {
        const response = htmlResponse(
          '<script>window.serverInitialData = {"csrfToken":"csrf"};</script>',
        );
        return {
          ...response,
          headers: {
            get: (name: string) =>
              name.toLowerCase() === "set-cookie"
                ? "session=value; Path=/"
                : response.headers.get(name),
          },
        };
      }
      return jsonResponse({
        total: 2,
        jobs: [
          row("job-1", "https://jobs.ashbyhq.com/example/job-1"),
          row("job-2", "https://careers.unlisted.example/job-2"),
        ],
        meta: { size: 2 },
      });
    };

    const result = await collectConsiderJobsResult(
      { now: new Date("2026-08-21T00:00:00Z") },
      { fetcher },
    );

    expect(result.jobs).toHaveLength(1);
    expect(result.evidence).toMatchObject({
      sourceTotal: 2,
      acceptingCount: 2,
      policyRejectedCount: 1,
    });
    expect(considerScanCompleteness(result)).toEqual({
      complete: true,
      reason: null,
    });
  });

  describe("43North listing age and reposts (audit 2026-10-16)", () => {
    const now = new Date("2026-10-16T12:00:00Z");
    const listing = (
      jobId: string,
      companyName: string,
      title: string,
      location: string,
      timeStamp: string,
      applyUrl: string,
    ) => ({
      applicationWindow: { status: "accepting" },
      applyUrl,
      companyName,
      jobId,
      locations: [location],
      timeStamp,
      title,
      url: applyUrl,
    });
    const rows = [
      listing(
        "18555",
        "Hypercare",
        "Future Internship Opportunities - Marketing, Business Operations, Customer Success",
        "Toronto, Ontario, Canada",
        "2022-12-22T03:52:12Z",
        "https://hypercare.applytojobs.ca/internships/18555",
      ),
      listing(
        "fulfillment-team-warehouse-remix",
        "ARCA",
        "Fulfillment Team/Warehouse – Remix",
        "Buffalo",
        "2024-03-15T00:00:00Z",
        "https://www.arcaindustries.com/jobs/fulfillment-team-warehouse-remix/",
      ),
      listing(
        "40131",
        "ACV Auctions",
        "Titles Account Support Representative",
        "Buffalo, NY, USA",
        "2026-10-07T04:00:00Z",
        "https://jobs.dayforcehcm.com/en-US/acv/CANDIDATEPORTAL/jobs/40131",
      ),
      listing(
        "40183",
        "ACV Auctions",
        "Titles Account Support Representative",
        "Buffalo, NY, USA",
        "2026-10-08T04:00:00Z",
        "https://jobs.dayforcehcm.com/en-US/acv/CANDIDATEPORTAL/jobs/40183",
      ),
      listing(
        "am9icg9zddryrzvj-av2nb-tamozm7cy",
        "Kangarootime",
        "Kangarootime - Customer Support",
        "Buffalo",
        "2026-08-31T23:55:50Z",
        "https://jobs.gem.com/43north/am9icG9zdDryRZvj_Av2nB-TAmozM7CY",
      ),
      listing(
        "ceefa211-93d6-4651-b796-73c0f645ad8d",
        "Jerry",
        "Customer Experience Advocate",
        "Buffalo, New York",
        "2026-10-13T00:00:00Z",
        "https://jobs.ashbyhq.com/Jerry.ai/ceefa211-93d6-4651-b796-73c0f645ad8d",
      ),
    ];
    const board =
      (detail: (url: string) => CollectorResponse): CollectorFetcher =>
      async (url) => {
        if (url === "https://jobs.43north.org/jobs") {
          const response = htmlResponse(
            '<script>window.serverInitialData = {"csrfToken":"csrf"};</script>',
          );
          return {
            ...response,
            headers: {
              get: (name: string) =>
                name.toLowerCase() === "set-cookie"
                  ? "session=value; Path=/"
                  : response.headers.get(name),
            },
          };
        }
        if (url === "https://jobs.43north.org/api-boards/search-jobs/") {
          return jsonResponse({
            total: rows.length,
            jobs: rows,
            meta: { size: rows.length },
          });
        }
        return detail(url);
      };

    it("leaves out listings older than 90 days and keeps a repost's newest copy", async () => {
      const result = await collectConsiderJobsResult(
        { now },
        { fetcher: board(() => htmlResponse("")) },
      );

      expect(result.jobs.map((job) => job.externalId)).toEqual([
        "40183",
        "am9icg9zddryrzvj-av2nb-tamozm7cy",
        "ceefa211-93d6-4651-b796-73c0f645ad8d",
      ]);
      expect(result.evidence).toMatchObject({
        sourceTotal: 6,
        staleRejectedCount: 2,
        repostDuplicateCount: 1,
      });
      // Deliberate exclusions do not make the scan incomplete.
      expect(considerScanCompleteness(result).complete).toBe(true);
    });

    it("drops a listing over 30 days old whose detail check failed", async () => {
      const result = await collectConsiderJobsResult(
        { now, verifyCanonicalDetails: true },
        {
          fetcher: board(() => ({
            ...htmlResponse("Service Unavailable"),
            ok: false,
            status: 503,
          })),
        },
      );

      // Kangarootime (posted 08/31) is dropped; Jerry (10/13) and the ACV
      // repost (10/08) stand on the board's listing.
      expect(result.jobs.map((job) => job.externalId)).toEqual([
        "40183",
        "ceefa211-93d6-4651-b796-73c0f645ad8d",
      ]);
      expect(result.evidence).toMatchObject({ unverifiedStaleCount: 1 });
    });
  });

  it("reports why a board scan is incomplete", () => {
    const completeness = considerScanCompleteness({
      jobs: [],
      status: "partial",
      partial: true,
      truncated: true,
      httpStatus: 200,
      pagesFetched: 8,
      detailFailures: [],
      goneDetails: [],
      failures: [
        {
          kind: "listing",
          code: "truncated",
          message: "Consider pagination reached the 8-page safety bound",
          httpStatus: 200,
          url: null,
          externalId: null,
        },
      ],
      evidence: { sourceTotal: 3, acceptingCount: 3, policyRejectedCount: 0 },
    });

    expect(completeness.complete).toBe(false);
    expect(completeness.reason).toContain("8-page safety bound");
  });

  it("counts a row the board lists twice instead of calling the scan short", () => {
    const completeness = considerScanCompleteness({
      jobs: [],
      status: "complete",
      partial: false,
      truncated: false,
      httpStatus: 200,
      pagesFetched: 1,
      detailFailures: [],
      goneDetails: [],
      failures: [],
      evidence: {
        sourceTotal: 3,
        acceptingCount: 2,
        repeatedRowCount: 1,
        policyRejectedCount: 2,
      },
    });
    expect(completeness.complete).toBe(true);
  });

  it("fails a board collection when the JSON request returns HTML", async () => {
    let call = 0;
    const result = await collectConsiderJobsResult(
      {},
      {
        fetcher: async () => {
          call += 1;
          if (call === 1) {
            const response = htmlResponse(
              '<script>window.serverInitialData = {"csrfToken":"csrf"};</script>',
            );
            return {
              ...response,
              headers: {
                get: (name: string) =>
                  name.toLowerCase() === "set-cookie"
                    ? "session=value; Path=/"
                    : response.headers.get(name),
              },
            };
          }
          return htmlResponse(
            "<!doctype html><html><title>Not Found</title></html>",
          );
        },
      },
    );

    expect(result).toMatchObject({
      status: "failed",
      partial: true,
      pagesFetched: 0,
    });
    expect(result.failures).toEqual([
      expect.objectContaining({
        kind: "listing",
        code: "invalid_json",
      }),
    ]);
  });

  it("rejects advertised responses over the configured size limit", async () => {
    const fetcher: CollectorFetcher = async () =>
      jsonResponse({ ok: true }, 10);
    await expect(
      fetchTextWithStatus("https://careers.example.test/large", {
        fetcher,
        maxResponseBytes: 5,
        ...approvedFetchPolicy,
      }),
    ).rejects.toMatchObject<Partial<CollectorError>>({
      code: "response_too_large",
    });
  });

  it("aborts a fetch that honors the injected timeout signal", async () => {
    const fetcher: CollectorFetcher = (_url, init) =>
      new Promise<CollectorResponse>((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
      });

    await expect(
      fetchTextWithStatus("https://careers.example.test/slow", {
        fetcher,
        timeoutMs: 5,
        retries: 0,
        ...approvedFetchPolicy,
      }),
    ).rejects.toMatchObject<Partial<CollectorError>>({ code: "timeout" });
  });

  it("retries transient server errors but not client errors", async () => {
    const statuses = [503, 200];
    let calls = 0;
    const fetcher: CollectorFetcher = async () => {
      const status = statuses[calls] ?? 404;
      calls += 1;
      return { ...jsonResponse({ ok: true }), ok: status < 400, status };
    };
    const options = { fetcher, retryDelayMs: 0, ...approvedFetchPolicy };

    const response = await fetchTextWithStatus(
      "https://careers.example.test/jobs",
      options,
    );
    expect(response.status).toBe(200);
    expect(calls).toBe(2);

    await expect(
      fetchTextWithStatus("https://careers.example.test/gone", options),
    ).rejects.toMatchObject<Partial<CollectorError>>({ status: 404 });
    expect(calls).toBe(3);
  });

  it("rejects public hosts outside the approved policy before invoking fetch", async () => {
    let fetchCalls = 0;
    const fetcher: CollectorFetcher = async () => {
      fetchCalls += 1;
      return jsonResponse({ ok: true });
    };

    await expect(
      fetchTextWithStatus("https://public.example.test/jobs", {
        fetcher,
        ...approvedFetchPolicy,
      }),
    ).rejects.toMatchObject<Partial<CollectorError>>({
      code: "unapproved_host",
    });
    expect(fetchCalls).toBe(0);
  });

  it("rejects an observable redirect that leaves the approved host", async () => {
    const fetcher: CollectorFetcher = async () => ({
      ok: true,
      status: 200,
      url: "https://other.example.test/jobs",
      headers: {
        get: (name: string) =>
          name.toLowerCase() === "content-length" ? "2" : null,
      },
      text: async () => "{}",
    });

    await expect(
      fetchTextWithStatus("https://careers.example.test/jobs", {
        fetcher,
        ...approvedFetchPolicy,
      }),
    ).rejects.toMatchObject<Partial<CollectorError>>({
      code: "unapproved_host",
    });
  });

  it("rejects unknown-length non-stream responses without calling text()", async () => {
    let textCalled = false;
    const fetcher: CollectorFetcher = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => {
        textCalled = true;
        return "{}";
      },
    });

    await expect(
      fetchTextWithStatus("https://careers.example.test/jobs", {
        fetcher,
        ...approvedFetchPolicy,
      }),
    ).rejects.toMatchObject<Partial<CollectorError>>({
      code: "response_too_large",
    });
    expect(textCalled).toBe(false);
  });
});
