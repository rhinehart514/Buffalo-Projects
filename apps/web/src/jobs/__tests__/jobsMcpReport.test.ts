import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import { registerJobsMcpTools, type JobsMcpReporting } from "../jobsMcpService";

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

async function connect(reports?: JobsMcpReporting) {
  const server = new McpServer({ name: "jobs-test", version: "0.0.0" });
  registerJobsMcpTools(server, { reports });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "jobs-test-client", version: "1.0.0" });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return client;
}

/** The Jobs tools with the report store and budget replaced by fakes. */
function setup(limited: Response | null = null) {
  const saved: JobReportRecord[] = [];
  const limit = vi.fn(async () => limited);
  const reports: JobsMcpReporting = {
    identifier: "ip:203.0.113.9",
    limit,
    findJob: (jobId) =>
      jobId === KNOWN.recordId || jobId === KNOWN.slug ? KNOWN : null,
    save: async (record) => {
      saved.push(record);
    },
    salt: () => "test-salt",
    now: () => new Date("2026-10-26T15:00:00.000Z"),
  };
  const call = async (args: ReportArguments) => {
    const client = await connect(reports);
    try {
      // SAFETY: report_job_issue answers with text content and, on success,
      // structuredContent; the tests read only these fields.
      return (await client.callTool({
        name: "report_job_issue",
        arguments: { ...args },
      })) as {
        isError?: boolean;
        structuredContent?: unknown;
        content: { text: string }[];
      };
    } finally {
      await client.close();
    }
  };
  return { call, saved, limit };
}

describe("report_job_issue", () => {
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
    expect(result.content[0]?.text).toContain("No published job matched");
    expect(saved).toHaveLength(0);
  });

  it("returns a tool error and stores nothing over budget", async () => {
    const { call, saved } = setup(
      Response.json({ code: "RATE_LIMITED" }, { status: 429 }),
    );
    const result = await call({ jobId: KNOWN.slug, reason: "closed" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Too many reports");
    expect(saved).toHaveLength(0);
  });

  it("is absent when the tools are registered without reporting", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    await client.close();
    expect(tools.map((tool) => tool.name)).toEqual([
      "search_jobs",
      "get_job",
      "list_job_sources",
    ]);
  });
});
