import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import * as eventSync from "@/events/syncLiveEvents";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import { toPublicJob } from "@/jobs/searchHelpers";

import {
  discoveryAppInputSchema,
  discoveryAppOutputSchema,
  discoveryAppResourceUri,
  registerDiscoveryAppResource,
  registerDiscoveryAppTools,
  type DiscoveryAppOptions,
} from "./discoveryApp";
import { eventsCapabilities } from "@/events/capability";
import { toAgentJob } from "@/search/jobs/agentJobs";
import { jobsCapabilities } from "@/search/jobs/capability";
import { offer } from "@/test/capabilityMcp";

const job = toAgentJob(
  toPublicJob(
    publishedJob(
      normalizeJobPosting({
        id: "job-fixture",
        externalId: "job-fixture",
        title: "Fixture engineer",
        employer: "Fixture employer",
        location: { city: "Buffalo", region: "NY", country: "US" },
        applicationUrl: "https://example.com/jobs/fixture",
        opportunityKind: "job",
        sector: "technology",
        workMode: "onsite",
        freshness: "current",
        source: {
          sourceId: "fixture",
          organization: "Fixture employer",
          sourceUrl: "https://example.com/jobs",
          sourceTier: "canonical-employer",
          sector: "technology",
          verifiedAt: "2026-10-06T12:00:00.000Z",
        },
      }),
      "2026-10-06T12:00:00.000Z",
      "checked-at-source",
    ),
    "2026-10-06T12:00:00.000Z",
  ),
);
const snapshot = buildPublishedEventsSnapshot(
  [
    {
      id: "event-fixture",
      name: "Fixture meetup",
      eventFamily: "Fixture series",
      type: "meetup",
      status: "active",
      dateOrCadence: "2026-10-13 6 PM to 9 PM",
      host: "Fixture organizer",
      venue: "Buffalo, NY",
      audience: "builders",
      sourceUrl: "https://example.com/events/fixture",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate: "2026-10-13",
      isRecurring: false,
      feedId: "fixture-feed",
    },
  ],
  { generatedAt: "2026-10-06T12:00:00.000Z", today: "2026-10-06" },
);
const clients: Client[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  vi.restoreAllMocks();
});

async function connected(options: DiscoveryAppOptions = {}) {
  const server = new McpServer({ name: "discovery-fixture", version: "1.0.0" });
  const jobs = jobsCapabilities({
    jev: { run: null, spendBudget: async () => true },
  });
  const events = eventsCapabilities({ snapshot });
  offer(
    server,
    [jobs.search, jobs.get, jobs.sources, ...Object.values(events)],
    { today: "2026-10-06" },
  );
  registerDiscoveryAppResource(server);
  registerDiscoveryAppTools(server, {
    getJob: (id) => (id === job.id ? job : null),
    events: { snapshot, today: () => "2026-10-06" },
    ...options,
  });
  const client = new Client({ name: "discovery-client", version: "1.0.0" });
  clients.push(client);
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);
  await client.listTools();
  return client;
}

describe("decoupled discovery MCP App", () => {
  it("accepts only 1–10 selected IDs, deduplicates them, and rejects supplied records", () => {
    expect(discoveryAppInputSchema.safeParse({}).success).toBe(false);
    expect(
      discoveryAppInputSchema.safeParse({
        jobs: Array.from({ length: 10 }, (_, i) => `job-${i}`),
        events: ["event"],
      }).success,
    ).toBe(false);
    expect(
      discoveryAppInputSchema.parse({
        jobs: ["job", "job"],
        events: ["event", "event"],
      }),
    ).toEqual({ jobs: ["job"], events: ["event"] });
    expect(discoveryAppInputSchema.safeParse({ jobs: [job] }).success).toBe(
      false,
    );
    expect(
      discoveryAppInputSchema.safeParse({ jobs: ["job"], resume: "private" })
        .success,
    ).toBe(false);
  });
  it("advertises corrected visual bytes on v2 while retaining v1 resource reads", async () => {
    const client = await connected();
    expect(discoveryAppResourceUri).toBe(
      "ui://buffalo-projects/discovery/v2.html",
    );
    const current = await client.readResource({ uri: discoveryAppResourceUri });
    const legacy = await client.readResource({
      uri: "ui://buffalo-projects/discovery/v1.html",
    });
    const currentContent = current.contents[0];
    const legacyContent = legacy.contents[0];
    if (
      !currentContent ||
      !legacyContent ||
      !("text" in currentContent) ||
      !("text" in legacyContent)
    ) {
      throw new Error("Expected text resources");
    }
    expect(currentContent.text).toContain("Pay unknown");
    expect(currentContent.text).not.toContain("Pay not disclosed");
    expect(legacyContent.text).toBe(currentContent.text);
    expect(legacyContent.uri).toBe("ui://buffalo-projects/discovery/v1.html");
  });
  it("links only the renderer, preserving the six existing search, detail and source tools", async () => {
    const client = await connected();
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(7);
    expect(tools.filter((tool) => tool._meta?.["ui"])).toHaveLength(1);
    const renderer = tools.find(
      (tool) => tool.name === "show_buffalo_opportunities",
    )!;
    expect(renderer._meta).toEqual({
      ui: {
        resourceUri: discoveryAppResourceUri,
        visibility: ["model", "app"],
      },
    });
    expect(renderer.annotations?.readOnlyHint).toBe(true);
    expect(
      (await client.readResource({ uri: discoveryAppResourceUri })).contents[0],
    ).toMatchObject({
      mimeType: "text/html;profile=mcp-app",
      _meta: {
        ui: {
          csp: { connectDomains: [], resourceDomains: [], frameDomains: [] },
        },
      },
    });
  });
  it("refetches a mixed shortlist and keeps absent IDs explicit with a complete text fallback", async () => {
    const reader = vi.fn((id: string) => (id === job.id ? job : null));
    const client = await connected({ getJob: reader });
    const response = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: {
        jobs: [job.id, job.id, "missing-job"],
        events: ["event-fixture", "missing-event"],
      },
    });
    expect(response.isError, JSON.stringify(response.content)).not.toBe(true);
    const data = discoveryAppOutputSchema.parse(response.structuredContent);
    expect(reader).toHaveBeenCalledTimes(2);
    expect(data.jobs[0]).toMatchObject({
      id: job.id,
      applicationUrl: job.applicationUrl,
    });
    expect(data.events[0]).toMatchObject({
      id: "event-fixture",
      checkedAt: null,
      nextDate: "2026-10-13",
    });
    expect(data.unavailable).toEqual([
      { kind: "job", id: "missing-job" },
      { kind: "event", id: "missing-event" },
    ]);
    const text = response.content[0];
    expect(text?.type).toBe("text");
    if (text?.type === "text") {
      expect(JSON.parse(text.text)).toEqual(data);
    }
  });
  it("reports events that expired since search and mismatched job records as unavailable", async () => {
    const client = await connected({
      getJob: () => ({ ...job, id: "different-id" }),
      events: { snapshot, today: () => "2027-01-01" },
    });
    const response = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: { jobs: [job.id], events: ["event-fixture"] },
    });
    expect(response.structuredContent).toMatchObject({
      jobs: [],
      events: [],
      unavailable: [
        { kind: "job", id: job.id },
        { kind: "event", id: "event-fixture" },
      ],
    });
  });

  it("loads the current Events version without an HTTP handler initializing it", async () => {
    const sync = vi.spyOn(eventSync, "syncLiveEvents").mockResolvedValue({
      version: "shortlist-live",
      generatedAt: "2030-01-01T12:00:00.000Z",
      records: snapshot.events.map((event) => ({
        ...event,
        startDate: "2030-01-02",
        dateOrCadence: "2030-01-02 6 PM to 9 PM",
      })),
    });
    const client = await connected({ events: { today: () => "2030-01-01" } });
    expect(sync).not.toHaveBeenCalled();
    const response = await client.callTool({
      name: "show_buffalo_opportunities",
      arguments: { events: ["event-fixture"] },
    });
    expect(sync).toHaveBeenCalledTimes(1);
    expect(
      discoveryAppOutputSchema.parse(response.structuredContent).events,
    ).toEqual([
      expect.objectContaining({
        id: "event-fixture",
        checkedAt: null,
        nextDate: "2030-01-02",
      }),
    ]);
  });
});
