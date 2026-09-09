import type { CollectorFetcher, CollectorResponse } from "../types";
import { fetchTextWithStatus } from "../http";
import type { CollectorError } from "../http";
import { collectGreenhouseJobsResult } from "../greenhouse";
import {
  collectJsonLdJobsResult,
  extractJsonLdJobPostingsWithEvidence,
} from "../jsonld";
import { collectLeverJobsResult } from "../lever";
import { collectConsiderJobsResult } from "../consider";
import { collectWorkdayJobsResult } from "../workday";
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
    expect(calls[0]?.init?.headers).toMatchObject({
      "User-Agent": "BuffaloProjectsJobsCollector/1.0",
    });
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

  it("collects Greenhouse board pages with numeric IDs and canonical hosted URLs", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return url.includes("page=2")
        ? jsonResponse({ jobs: [] })
        : jsonResponse(greenhousePage);
    };

    const jobs = (
      await collectGreenhouseJobsResult(
        {
          boardToken: "example",
          sourceId: "example-greenhouse",
          organization: "Example Media",
          pageSize: 2,
          maxPages: 2,
        },
        { fetcher },
      )
    ).jobs;

    expect(calls).toHaveLength(2);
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
      { fetcher },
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

    const result = await collectConsiderJobsResult({}, { fetcher });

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
        ...approvedFetchPolicy,
      }),
    ).rejects.toMatchObject<Partial<CollectorError>>({ code: "timeout" });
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
