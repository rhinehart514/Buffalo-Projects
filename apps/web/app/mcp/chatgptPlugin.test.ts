import "@/test/pinJobsSnapshotClock";

// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, it } from "vitest";

import { handlePublicMcpRequest } from "./handler";
import { createPublicMcpServer } from "./publicServer";

import {
  discoveryAppOutputSchema,
  discoveryAppResourceUri,
} from "@/adapters/mcp/discoveryApp";
import { createEventsMcpServer } from "@/events/mcp";
import { createJobsMcpServer } from "@/jobs/jobsMcpService";
import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import { getPublishedJobById } from "@/jobs/jobSearchService";
import { normalizeJobPosting } from "@/jobs/normalize";
import { publishedJob } from "@/jobs/facts";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import { runPluginAcceptance } from "../../scripts/chatgpt-plugin-smoke.mjs";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

// Synthetic renderer inventory uses its real public-reader injection seam.
// General SDK search acceptance separately reads the committed local Jobs artifact.
const generatedAt = new Date(Date.now() - 1_000).toISOString();
const observedAt = new Date(Date.now() - 3_600_000).toISOString();
const job = (
  id: string,
  checkedAt = observedAt,
  deadline: string | null = null,
) =>
  publishedJob(
    normalizeJobPosting({
      id,
      externalId: id,
      title: `Synthetic opening ${id}`,
      employer: "Synthetic employer",
      applicationUrl: `https://example.com/jobs/${id}`,
      location: { city: "Buffalo", region: "NY", country: "US" },
      opportunityKind: "job",
      sector: "technology",
      workMode: "onsite",
      sourceTier: "canonical-employer",
      employmentType: "full_time",
      freshness: "current",
      postedAt: observedAt,
      deadline,
      source: {
        sourceId: `source-${id}`,
        organization: "Synthetic source",
        sourceUrl: `https://example.com/sources/${id}`,
        sourceTier: "canonical-employer",
        sector: "technology",
        verifiedAt: checkedAt,
      },
    }),
    checkedAt,
    "checked-at-source",
  );
const jobSnapshot: PublishedJobsSnapshot = {
  schemaVersion: 3,
  generatedAt,
  jobs: [
    job("synthetic-job-a"),
    job("synthetic-job-b"),
    job("synthetic-stale-job", "2020-01-01T00:00:00.000Z"),
    job("synthetic-expired-job", observedAt, "2020-01-01"),
  ],
  coverage: {
    activePostingCount: 2,
    sourceReportedPostingCount: 4,
    checkedPostingCount: 4,
    retainedPostingCount: 0,
    sourceCount: 1,
    healthySourceCount: 1,
    retainedSourceCount: 0,
    failedSourceCount: 0,
  },
  sourceRuns: [],
};

const today = "2026-10-06";
const events = {
  today: () => today,
  snapshot: buildPublishedEventsSnapshot(
    [
      ...["a", "b"].map((suffix) => ({
        id: `synthetic-event-${suffix}`,
        name: `Synthetic workshop ${suffix}`,
        eventFamily: "Synthetic workshops",
        type: "workshop",
        status: "scheduled",
        dateOrCadence: "2026-10-13",
        host: "Synthetic organizer",
        venue: "Synthetic venue",
        audience: "Builders",
        sourceUrl: `https://example.com/events/${suffix}`,
        imagePath: null,
        imageAlt: null,
        imageSourceUrl: null,
        startDate: null,
        isRecurring: false,
        feedId: null,
        observedAt: null,
      })),
      {
        id: "synthetic-expired-event",
        name: "Expired synthetic workshop",
        eventFamily: "Synthetic workshops",
        type: "workshop",
        status: "scheduled",
        dateOrCadence: "2020-01-01",
        host: "Synthetic organizer",
        venue: "Synthetic venue",
        audience: "Builders",
        sourceUrl: "https://example.com/events/expired",
        imagePath: null,
        imageAlt: null,
        imageSourceUrl: null,
        startDate: null,
        isRecurring: false,
        feedId: null,
        observedAt: null,
      },
    ],
    { generatedAt: "2026-10-01T12:00:00.000Z", today },
  ),
};

const publicReader: PublicNetworkMcpReader = {
  findOrganizations: async () => [],
  getOrganization: async () => null,
  listOrganizationActivity: async (input) => ({
    contractVersion: "1.0.0",
    organizationId: input.organizationId,
    jobs: [],
    events: [],
    spaces: [],
    cohorts: [],
  }),
  getSpace: async () => null,
  listPublicCohorts: async () => [],
  getPublicCohort: async () => null,
  resolveCanonicalIdentity: async () => ({
    canonical: null,
    detailsUrl: null,
    correctionUrl: null,
  }),
};
const fixtureNow = new Date();
const fixtureGetJob = (id: string) =>
  getPublishedJobById(id, { snapshot: jobSnapshot, now: fixtureNow });
const fixtureServer = () =>
  createPublicMcpServer({
    publicReader,
    events,
    intelligence: { enabled: false },
    discoveryApp: { getJob: fixtureGetJob },
  });
const clients: Client[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
});

async function connect(
  createServer: () => McpServer = () =>
    createPublicMcpServer({
      publicReader,
      events,
      intelligence: { enabled: false },
    }),
  withUi = true,
) {
  const client = new Client(
    { name: "chatgpt-plugin-contract-test", version: "1.0.0" },
    {
      capabilities: withUi
        ? {
            extensions: {
              "io.modelcontextprotocol/ui": {
                mimeTypes: ["text/html;profile=mcp-app"],
              },
            },
          }
        : {},
    },
  );
  clients.push(client);
  const methods: string[] = [];
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        if (request.method === "POST") {
          const body = await request.clone().json();
          methods.push(body.method);
        }
        return handlePublicMcpRequest(request, {
          enforceRateLimit: async () => ({ allowed: true }),
          createServer,
        });
      },
    }),
  );
  return { client, methods };
}

describe("ChatGPT discovery plugin HTTP acceptance", () => {
  it("runs real SDK initialization, schema validation, search/detail/pagination, display and negative calls", async () => {
    const { client, methods } = await connect();
    const receipt = await runPluginAcceptance(client);
    expect(receipt).toMatchObject({
      toolCount: 26,
      resourceUri: discoveryAppResourceUri,
      protocolAcceptance: "passed",
      hostInstallation: "not observed",
      productionFreshness: "not established",
    });
    expect(
      receipt.domains.every(
        (domain: { pagination: string }) => domain.pagination === "exercised",
      ),
    ).toBe(true);
    expect(methods).toContain("initialize");
    expect(methods).toContain("notifications/initialized");
    expect(methods).toContain("resources/read");
    expect(
      methods.filter((method) => method === "tools/call").length,
    ).toBeGreaterThan(10);
  });

  it("preserves standalone three-tool aliases including descriptions and schemas", async () => {
    const { client } = await connect();
    const combined = await client.listTools();
    for (const [factory, toolCount] of [
      [() => createJobsMcpServer(), 4],
      [() => createEventsMcpServer(events), 5],
    ] as const) {
      const legacy = await connect(factory);
      const list = await legacy.client.listTools();
      expect(list.tools).toHaveLength(toolCount);
      for (const tool of list.tools) {
        expect(
          combined.tools.find((candidate) => candidate.name === tool.name),
        ).toEqual(tool);
        expect(tool._meta?.ui).toBeUndefined();
      }
    }
  });

  it("keeps complete source-linked text results usable without MCP Apps capability", async () => {
    const { client } = await connect(fixtureServer, false);
    const result = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: {
        jobs: ["source-synthetic-job-a:synthetic-job-a"],
        events: ["synthetic-event-a"],
      },
    });
    const output = discoveryAppOutputSchema.parse(result.structuredContent);
    const fallback = result.content.find((block) => block.type === "text");
    expect(fallback?.type).toBe("text");
    if (fallback?.type !== "text") {
      throw new Error("Text fallback required");
    }
    expect(JSON.parse(fallback.text)).toEqual(output);
    expect(output.jobs[0]?.applicationUrl).toBe(
      "https://example.com/jobs/synthetic-job-a",
    );
    expect(output.events[0]?.sourceUrl).toBe("https://example.com/events/a");
  });

  it("rechecks publication and expiry through the injected owning reader and reports unavailable refs", async () => {
    const { client } = await connect(fixtureServer);
    const result = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: {
        jobs: [
          "source-synthetic-job-a:synthetic-job-a",
          "source-synthetic-stale-job:synthetic-stale-job",
          "source-synthetic-expired-job:synthetic-expired-job",
          "missing",
        ],
        events: ["synthetic-event-a", "synthetic-expired-event", "missing"],
      },
    });
    const output = discoveryAppOutputSchema.parse(result.structuredContent);
    expect(output.jobs.map((job) => job.id)).toEqual([
      "source-synthetic-job-a:synthetic-job-a",
    ]);
    expect(output.events.map((event) => event.id)).toEqual([
      "synthetic-event-a",
    ]);
    expect(output.events[0]?.checkedAt).toBeNull();
    expect(output.unavailable).toEqual([
      { kind: "job", id: "source-synthetic-stale-job:synthetic-stale-job" },
      { kind: "job", id: "source-synthetic-expired-job:synthetic-expired-job" },
      { kind: "job", id: "missing" },
      { kind: "event", id: "synthetic-expired-event" },
      { kind: "event", id: "missing" },
    ]);
  });

  it("deduplicates selected IDs but retains the mixed 10-reference bound", async () => {
    const { client } = await connect(fixtureServer);
    const result = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: {
        jobs: [
          "source-synthetic-job-a:synthetic-job-a",
          "source-synthetic-job-a:synthetic-job-a",
        ],
        events: ["synthetic-event-a", "synthetic-event-a"],
      },
    });
    const output = discoveryAppOutputSchema.parse(result.structuredContent);
    expect(output.jobs).toHaveLength(1);
    expect(output.events).toHaveLength(1);
    const tooMany = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: {
        jobs: Array.from({ length: 6 }, (_, index) => `job-${index}`),
        events: Array.from({ length: 5 }, (_, index) => `event-${index}`),
      },
    });
    expect(tooMany.isError).toBe(true);
  });

  it("does not accept a mismatched record returned by an injected owning reader", async () => {
    const { client } = await connect(() =>
      createPublicMcpServer({
        publicReader,
        events,
        intelligence: { enabled: false },
        discoveryApp: {
          getJob: () => fixtureGetJob("source-synthetic-job-a:synthetic-job-a"),
        },
      }),
    );
    const result = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: { jobs: ["different-id"] },
    });
    const output = discoveryAppOutputSchema.parse(result.structuredContent);
    expect(output.jobs).toEqual([]);
    expect(output.unavailable).toEqual([{ kind: "job", id: "different-id" }]);
  });
});
