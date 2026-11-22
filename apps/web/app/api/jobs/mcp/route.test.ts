// @vitest-environment node
// The route bounds the body by rebuilding the Request; jsdom's AbortSignal is
// not the one Node's Request accepts.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPublicDataMcpRoute } from "@/composition/publicDataMcpRoute";
import { createJobsMcpServer } from "@/jobs/jobsMcpService";
import { getPublishedJobById } from "@/jobs/jobSearchService";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { findReportedJob } from "@/jobs/reports/published";
import type { PublicDataMcpRouteDependencies } from "@/composition/publicDataMcpRoute";
import { GET, POST as routePOST } from "./route";

const mockVerifyOrganization =
  vi.fn<PublicDataMcpRouteDependencies["verifyOrganization"]>();
const mockReserveOrganizationQuery =
  vi.fn<PublicDataMcpRouteDependencies["reserveOrganizationQuery"]>();
const mockRateLimit = vi.fn<PublicDataMcpRouteDependencies["rateLimit"]>();
const completedSearches: { matchingCount: number; returnedCount: number }[] =
  [];
const { POST } = createPublicDataMcpRoute(
  {
    path: "/api/jobs/mcp",
    rateLimitScope: "jobs-mcp",
    name: "Buffalo Jobs MCP",
    description: "Jobs MCP HTTP fixture",
    privacy: "Non-identifying criteria only",
    tools: [],
    createServer: () =>
      createJobsMcpServer({
        jev: { run: null, spendBudget: async () => true },
        onSearchCompleted: (result) => {
          completedSearches.push(result);
        },
        reports: {
          identifier: "ip:test",
          limit: async () => null,
          findJob: (id) =>
            findReportedJob(id, PUBLISHED_JOBS_SNAPSHOT.generatedAt),
          save: async () => {
            throw new Error("Report storage unavailable");
          },
          salt: () => "test-salt",
          now: () => new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt),
        },
      }),
  },
  {
    verifyOrganization: mockVerifyOrganization,
    reserveOrganizationQuery: mockReserveOrganizationQuery,
    rateLimit: mockRateLimit,
    limitIp: async () => ({ allowed: true }),
  },
);

const REPORTABLE_JOB_ID = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
  (job) =>
    job.id && findReportedJob(job.id, PUBLISHED_JOBS_SNAPSHOT.generatedAt),
)!.id!;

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
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
  completedSearches.length = 0;
  mockVerifyOrganization.mockResolvedValue(null);
  mockReserveOrganizationQuery.mockResolvedValue({ ok: true });
  mockRateLimit.mockResolvedValue({ allowed: true });
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("/api/jobs/mcp", () => {
  it("initializes as a standard MCP server", async () => {
    const response = await routePOST(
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
    const response = await routePOST(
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
    expect(search!.outputSchema.properties).toHaveProperty("unreadSources");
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

  it("searches real published jobs and preserves their source authority", async () => {
    const response = await POST(
      mcpRequest({
        id: 3,
        method: "tools/call",
        params: { name: "search_jobs", arguments: { limit: 2 } },
      }),
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.result.isError).not.toBe(true);
    const result = body.result.structuredContent;
    expect(result.jobs).toHaveLength(2);
    expect(result.unreadSources).toEqual([]);
    for (const job of result.jobs) {
      const source = getPublishedJobById(job.id, {
        now: new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt),
      });
      expect(source).not.toBeNull();
      expect(job).toMatchObject({
        title: source!.title,
        firstSeenAt: source!.firstSeenAt,
        applicationUrl: source!.applicationUrl,
        source: {
          organization: source!.source.organization,
          sourceUrl: source!.source.sourceUrl,
        },
      });
    }
    expect(result.guidance).toMatchObject({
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
    expect(completedSearches).toEqual([]);
  });

  it("accepts optional free organization keys and reserves aggregate use transactionally", async () => {
    mockVerifyOrganization.mockResolvedValue({
      orgId: "org-1",
      org: {
        type: "recruiter",
        verified: true,
        mcpEnabled: true,
        queryCount: 2,
        queryLimit: 100,
        queryWindowDays: 30,
        queryWindowStartedAt: null,
      },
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
      org: {
        type: "recruiter",
        verified: true,
        mcpEnabled: true,
        queryCount: 2,
        queryLimit: 100,
        queryWindowDays: 30,
        queryWindowStartedAt: null,
      },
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
    expect(completedSearches).toEqual([]);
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
