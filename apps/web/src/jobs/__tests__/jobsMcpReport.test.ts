// @vitest-environment node
// The route bounds the body by rebuilding the Request; jsdom's AbortSignal is
// not the one Node's Request accepts.

import "@/jobs/collectors/testRobots";

import { describe, expect, it, vi } from "vitest";

import { createJobsMcpServer, type JobsMcpReporting } from "../jobsMcpService";

import { createPublicDataMcpRoute } from "@/composition/publicDataMcpRoute";
import type { JobReportRecord } from "@/jobs/reports/schema";
import { hashReporter } from "@/jobs/reports/store";

const KNOWN = {
  slug: "example-health-patient-care-assistant-abc123",
  recordId: "example-health:1",
  employer: "Example Health",
  sourceId: "example-health",
  sourceOrganization: "Example Health",
};

interface ReportArguments {
  jobId: string;
  reason: string;
  note?: string;
}

/** The Jobs MCP over HTTP, with the report store and budget replaced by fakes. */
function setup(limited: Response | null = null) {
  const saved: JobReportRecord[] = [];
  const limit = vi.fn(async () => limited);
  const reportsFor = (request: Request): JobsMcpReporting => ({
    identifier: `ip:${request.headers.get("x-test-ip") ?? "unknown"}`,
    limit,
    findJob: (jobId) =>
      jobId === KNOWN.recordId || jobId === KNOWN.slug ? KNOWN : null,
    save: async (record) => {
      saved.push(record);
    },
    salt: () => "test-salt",
    now: () => new Date("2026-10-26T15:00:00.000Z"),
  });
  const route = createPublicDataMcpRoute(
    {
      path: "/api/jobs/mcp",
      rateLimitScope: "jobs-mcp",
      name: "Buffalo Jobs MCP",
      description: "test",
      privacy: "test",
      tools: [],
      createServer: (request) =>
        createJobsMcpServer({ reports: reportsFor(request) }),
    },
    {
      verifyOrganization: vi.fn(async () => null),
      reserveOrganizationQuery: vi.fn(async () => ({ ok: true as const })),
      rateLimit: vi.fn(async () => ({ allowed: true })),
      limitIp: async () => ({ allowed: true }),
    },
  );
  const call = async (args: ReportArguments) => {
    const response = await route.POST(
      new Request("https://buffaloprojects.com/api/jobs/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          "x-test-ip": "203.0.113.9",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "report_job_issue", arguments: args },
        }),
      }),
    );
    expect(response.status).toBe(200);
    return (await response.json()).result;
  };
  return { call, saved, limit };
}

describe("report_job_issue over /api/jobs/mcp", () => {
  it("stores one report against the published job, keyed to the caller", async () => {
    const { call, saved, limit } = setup();
    const result = await call({
      jobId: KNOWN.recordId,
      reason: "wrong-pay",
      note: " Posting says $22/hour ",
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      status: "received",
      jobId: KNOWN.slug,
      reason: "wrong-pay",
    });
    expect(limit).toHaveBeenCalledWith("ip:203.0.113.9");
    expect(saved).toEqual([
      {
        jobId: KNOWN.slug,
        jobRecordId: KNOWN.recordId,
        employer: "Example Health",
        sourceId: "example-health",
        sourceOrganization: "Example Health",
        reason: "wrong-pay",
        note: "Posting says $22/hour",
        createdAt: "2026-10-26T15:00:00.000Z",
        ipHash: hashReporter("ip:203.0.113.9", "test-salt"),
        channel: "mcp",
      },
    ]);
  });

  it("stores a second report for a second call", async () => {
    const { call, saved } = setup();
    await call({ jobId: KNOWN.slug, reason: "closed" });
    await call({ jobId: KNOWN.slug, reason: "closed" });
    expect(saved).toHaveLength(2);
  });

  it("returns a tool error and stores nothing for an unknown job", async () => {
    const { call, saved } = setup();
    const result = await call({ jobId: "made-up", reason: "closed" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("No published job matched");
    expect(saved).toHaveLength(0);
  });

  it("returns a tool error and stores nothing over budget", async () => {
    const { call, saved } = setup(
      Response.json({ code: "RATE_LIMITED" }, { status: 429 }),
    );
    const result = await call({ jobId: KNOWN.slug, reason: "closed" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Too many reports");
    expect(saved).toHaveLength(0);
  });

  it("is absent when the server is built without reporting", async () => {
    const server = createJobsMcpServer();
    const route = createPublicDataMcpRoute(
      {
        path: "/api/jobs/mcp",
        rateLimitScope: "jobs-mcp",
        name: "t",
        description: "t",
        privacy: "t",
        tools: [],
        createServer: () => server,
      },
      {
        verifyOrganization: vi.fn(async () => null),
        reserveOrganizationQuery: vi.fn(async () => ({ ok: true as const })),
        rateLimit: vi.fn(async () => ({ allowed: true })),
        limitIp: async () => ({ allowed: true }),
      },
    );
    const body = await (
      await route.POST(
        new Request("https://buffaloprojects.com/api/jobs/mcp", {
          method: "POST",
          headers: {
            Accept: "application/json, text/event-stream",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/list",
            params: {},
          }),
        }),
      )
    ).json();
    expect(
      body.result.tools.map((tool: { name: string }) => tool.name),
    ).toEqual([
      "search_jobs",
      "get_job",
      "list_job_sources",
      "get_buffalo_projects_vision",
    ]);
  });
});
