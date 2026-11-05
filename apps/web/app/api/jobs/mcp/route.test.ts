// @vitest-environment node
// The route bounds the body by rebuilding the Request; jsdom's AbortSignal is
// not the one Node's Request accepts.

import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as JobSearchService from "@/services/jobSearchService";

const {
  mockSearchPublishedJobs,
  mockVerifyOrganization,
  mockReserveOrganizationQuery,
  mockRateLimit,
} = vi.hoisted(() => ({
  mockSearchPublishedJobs: vi.fn(),
  mockVerifyOrganization: vi.fn(),
  mockReserveOrganizationQuery: vi.fn(),
  mockRateLimit: vi.fn(),
}));

vi.mock("@/services/jobSearchService", async (importOriginal) => ({
  ...(await importOriginal<typeof JobSearchService>()),
  searchPublishedJobs: mockSearchPublishedJobs,
}));

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: mockVerifyOrganization,
  reserveDiscoveryOrgQuery: mockReserveOrganizationQuery,
}));

vi.mock("@/lib/http/requestRateLimit", () => ({
  enforceApiRateLimit: mockRateLimit,
}));

import { GET, POST } from "./route";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { findReportedJob } from "@/jobs/reports/published";

// A job the snapshot still lists, read from it so no refresh closes it.
const REPORTABLE_JOB_ID = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
  (job) => job.id && findReportedJob(job.id),
)!.id!;

const SEARCH_RESULT = {
  jobs: [
    {
      id: "job-1",
      externalId: "1",
      sourceId: "example-health",
      sourceTier: "canonical-employer",
      url: "https://example.org/jobs/1",
      sourceUrl: "https://example.org/careers",
      facts: {
        pay: {
          value: { min: 21, max: 24, period: "hour", currency: "USD" },
          quote: "$21-$24/hour",
          origin: "description",
        },
        experience: null,
        workMode: null,
        deadline: null,
        skills: [{ value: "cna", requirement: "required" }],
      },
      attributes: {
        workMode: null,
        degree: {
          value: "not_required",
          basis: "classified",
          confidence: 0.97,
        },
        seniority: null,
        builderFit: 0.2,
      },
      title: "Patient Care Assistant",
      employer: "Example Health",
      location: {
        display: "Amherst, NY, US",
        city: "Amherst",
        region: "NY",
        country: "US",
        workMode: "onsite",
      },
      opportunityKind: "job",
      sector: "healthcare",
      workMode: "onsite",
      employmentType: "full_time",
      compensation: {
        original: "$21-$24/hour",
        currency: "USD",
        min: 21,
        max: 24,
        period: "hour",
        provenance: "disclosed",
        annualMin: null,
        annualMax: null,
        annualization: "estimated",
      },
      firstSeenAt: "2026-08-10T12:00:00.000Z",
      postedAt: "2026-08-09T12:00:00.000Z",
      deadline: null,
      checkedAt: "2026-08-10",
      freshness: "current",
      applicationUrl: "https://example.org/jobs/1",
      source: {
        id: "example-health",
        sourceId: "example-health",
        organization: "Example Health",
        sourceUrl: "https://example.org/careers",
        sourceTier: "canonical-employer",
        sector: "healthcare",
        geography: "Amherst, NY, US",
        platform: null,
        sourceType: null,
        careersUrl: null,
        verifiedAt: "2026-08-10",
      },
      image: null,
    },
  ],
  pagination: {
    limit: 10,
    cursor: null,
    nextCursor: null,
    hasMore: false,
    totalMatching: 1,
  },
  coverage: {
    checkedAt: "2026-08-10T12:00:00.000Z",
    cacheReadStatus: "not-applicable",
    cacheError: null,
    cacheDocumentsRead: 0,
    healthySourceCount: 20,
    quarantinedSourceCount: 0,
    failedSourceCount: 0,
    staleSourceCount: 0,
    evidenceStatus: "current",
    expiredPostingCount: 0,
    seedPostingCount: 0,
    cachedPostingCount: 0,
    activePostingCount: 770,
    matchingPostingCount: 1,
    returnedPostingCount: 1,
  },
};

function mcpRequest(body: Record<string, unknown>, token?: string) {
  const headers = new Headers({
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
  });
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return new Request("https://buffaloprojects.com/api/jobs/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", ...body }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  // The per-IP MCP limit uses its process-local budget, not .env.test's Redis.
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  mockSearchPublishedJobs.mockResolvedValue(SEARCH_RESULT);
  mockVerifyOrganization.mockResolvedValue(null);
  mockReserveOrganizationQuery.mockResolvedValue({ ok: true });
  mockRateLimit.mockResolvedValue({ allowed: true });
});

describe("/api/jobs/mcp", () => {
  it("initializes as a standard MCP server", async () => {
    const response = await POST(
      mcpRequest({
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "test-client", version: "1.0.0" },
        },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.serverInfo.name).toBe("buffalo-jobs");
    expect(body.result.capabilities.tools).toBeDefined();
  });

  it("lists the jobs tools with output schemas, read-only except the report tool", async () => {
    const response = await POST(
      mcpRequest({ id: 2, method: "tools/list", params: {} }),
    );
    const body = await response.json();
    const [search, get, sources, report] = body.result.tools as {
      outputSchema: {
        properties: Record<
          string,
          { items?: { properties: Record<string, unknown> } }
        >;
      };
      annotations: Record<string, boolean>;
    }[];
    expect(
      Object.keys(search!.outputSchema.properties["jobs"]!.items!.properties),
    ).toEqual(
      expect.arrayContaining(["id", "facts", "compensation", "applicationUrl"]),
    );
    expect(get!.outputSchema.properties).toHaveProperty("job");
    expect(sources!.outputSchema.properties).toHaveProperty("sources");

    expect(response.status).toBe(200);
    expect(
      body.result.tools.map((tool: { name: string }) => tool.name),
    ).toEqual([
      "search_jobs",
      "get_job",
      "list_job_sources",
      "report_job_issue",
      "get_buffalo_projects_vision",
    ]);
    for (const tool of [search, get, sources]) {
      expect(tool!.annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
    }
    expect(report!.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    });
    expect(report!.outputSchema.properties).toHaveProperty("status");
  });

  it("resolves report_job_issue against the published job and says when it cannot store", async () => {
    vi.stubEnv("JOB_REPORT_IP_SALT", "test-salt");
    const body = await (
      await POST(
        mcpRequest({
          id: 8,
          method: "tools/call",
          params: {
            name: "report_job_issue",
            arguments: {
              jobId: REPORTABLE_JOB_ID,
              reason: "closed",
            },
          },
        }),
      )
    ).json();

    // Unit tests carry no admin credentials, so the save itself fails.
    expect(body.result.isError).toBe(true);
    expect(JSON.stringify(body.result.content)).toMatch(/could not be saved/i);
  });

  it("rejects report_job_issue arguments outside the tool contract before storing", async () => {
    for (const args of [
      { jobId: "job-1", reason: "spam" },
      { jobId: "job-1", reason: "other", resume: "private resume text" },
    ]) {
      const body = await (
        await POST(
          mcpRequest({
            id: 9,
            method: "tools/call",
            params: { name: "report_job_issue", arguments: args },
          }),
        )
      ).json();
      expect(body.result.isError).toBe(true);
    }
  });

  it("searches with non-identifying criteria and returns source authority", async () => {
    const response = await POST(
      mcpRequest({
        id: 3,
        method: "tools/call",
        params: {
          name: "search_jobs",
          arguments: {
            query: "patient care",
            location: "Amherst",
            sector: "healthcare",
            minPay: 20,
            compensationPeriod: "hour",
            noDegreeRequired: true,
            seniority: "entry",
            skill: "CNA",
            newSince: "2026-08-01T00:00:00.000Z",
            sort: "builder-fit",
            limit: 10,
          },
        },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockSearchPublishedJobs).toHaveBeenCalledWith(
      expect.objectContaining({
        search: "patient care",
        location: "Amherst",
        sector: "healthcare",
        minPay: 20,
        compensationPeriod: "hour",
        payDisclosed: false,
        noDegreeRequired: true,
        seniority: "entry",
        skill: "CNA",
        newSince: new Date("2026-08-01T00:00:00.000Z"),
        sort: "builder-fit",
        limit: 10,
      }),
    );
    expect(body.result.structuredContent.jobs[0]).toMatchObject({
      title: "Patient Care Assistant",
      firstSeenAt: "2026-08-10T12:00:00.000Z",
      applicationUrl: "https://example.org/jobs/1",
      source: { organization: "Example Health" },
    });
    expect(body.result.structuredContent.guidance).toMatchObject({
      applicationAuthority: expect.stringContaining("decides whether to apply"),
      privacy: expect.stringContaining("Do not send names"),
    });
  });

  it("rejects candidate records that are outside the tool contract", async () => {
    const response = await POST(
      mcpRequest({
        id: 4,
        method: "tools/call",
        params: {
          name: "search_jobs",
          arguments: {
            query: "healthcare",
            candidateName: "Private Person",
            resume: "private resume text",
          },
        },
      }),
    );
    const body = await response.json();

    expect(body.result.isError).toBe(true);
    expect(mockSearchPublishedJobs).not.toHaveBeenCalled();
  });

  it("does not present uncertain normalized compensation as source fact", async () => {
    mockSearchPublishedJobs.mockResolvedValue({
      ...SEARCH_RESULT,
      jobs: [
        {
          ...SEARCH_RESULT.jobs[0],
          compensation: {
            ...SEARCH_RESULT.jobs[0]!.compensation,
            original: "$60,000 to $63,000 per year",
            currency: "PER",
            min: 60_000,
            max: 63_000,
            period: "week",
            provenance: "unknown",
          },
        },
      ],
    });

    const response = await POST(
      mcpRequest({
        id: 6,
        method: "tools/call",
        params: { name: "search_jobs", arguments: { query: "nurse" } },
      }),
    );
    const body = await response.json();

    expect(body.result.structuredContent.jobs[0].compensation).toEqual({
      display: "$60,000 to $63,000 per year",
      currency: null,
      min: null,
      max: null,
      period: "unknown",
      provenance: "unknown",
    });
  });

  it("accepts optional free organization keys and reserves aggregate use transactionally", async () => {
    mockVerifyOrganization.mockResolvedValue({
      orgId: "org-1",
      org: { queryCount: 2, queryLimit: 100 },
    });

    const response = await POST(
      mcpRequest(
        {
          id: 5,
          method: "tools/call",
          params: { name: "search_jobs", arguments: { query: "nurse" } },
        },
        "bd_live_partner",
      ),
    );

    expect(response.status).toBe(200);
    expect(mockReserveOrganizationQuery).toHaveBeenCalledWith("org-1");
  });

  it("refuses a partner query when its atomic quota reservation fails", async () => {
    mockVerifyOrganization.mockResolvedValue({
      orgId: "org-1",
      org: { queryCount: 2, queryLimit: 100 },
    });
    mockReserveOrganizationQuery.mockResolvedValue({
      ok: false,
      reason: "quota-exceeded",
    });

    const response = await POST(
      mcpRequest(
        {
          id: 7,
          method: "tools/call",
          params: { name: "search_jobs", arguments: { query: "nurse" } },
        },
        "bd_live_partner",
      ),
    );
    expect(response.status).toBe(429);
    expect(mockSearchPublishedJobs).not.toHaveBeenCalled();
  });

  it("describes free access and privacy over GET", async () => {
    const response = GET(
      new Request("https://buffaloprojects.com/api/jobs/mcp"),
    );
    const body = await response.json();

    expect(body.authentication.required).toBe(false);
    expect(body.privacy).toContain("does not accept resumes");
    expect(body.tools).toEqual([
      "search_jobs",
      "get_job",
      "list_job_sources",
      "report_job_issue",
      "get_buffalo_projects_vision",
    ]);
  });
});
