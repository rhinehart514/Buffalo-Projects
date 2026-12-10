import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { publicJsonSchema } from "@/composition/publicSchemas";
import { EVENT_FEEDS } from "@/events/feeds";
import { getEventsSnapshot } from "@/events/publicIndex";
import {
  getEventHistoryMcpOutputSchema,
  registerEventsMcpTools,
  requestedVenueSlug,
  searchEventsMcpOutputSchema,
  type EventsMcpServerOptions,
} from "@/events/mcp";

/** The Events tools alone, as /mcp registers them. */
function createEventsMcpServer(options?: EventsMcpServerOptions) {
  const server = new McpServer({ name: "events-test", version: "0.0.0" });
  registerEventsMcpTools(server, options);
  return server;
}

// The live snapshot changes daily, so these tests assert shape and
// consistency, never counts.
let client: Client;

beforeEach(async () => {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  client = new Client({ name: "events-test-client", version: "1.0.0" });
  await Promise.all([
    createEventsMcpServer().connect(serverTransport),
    client.connect(clientTransport),
  ]);
  // Listing tools makes the SDK client validate every structuredContent
  // against the tool's advertised outputSchema.
  await client.listTools();
});

afterEach(async () => {
  await client.close();
});

describe("events MCP over the live snapshot", () => {
  it("returns live events that satisfy the output and published schemas", async () => {
    const validator = z.fromJSONSchema(publicJsonSchema("event.json")!);
    const result = await client.callTool({
      name: "search_events",
      arguments: { limit: 50, detail: "full" },
    });
    const output = searchEventsMcpOutputSchema.parse(result.structuredContent);

    expect(output.events.length).toBeGreaterThan(0);
    expect(output.pagination.totalMatching).toBeLessThanOrEqual(
      getEventsSnapshot().events.length,
    );
    for (const event of output.events) {
      expect(validator.safeParse(event).success).toBe(true);
    }
    const dates = output.events.map((event) => event.nextDate ?? "");
    expect(dates).toEqual([...dates].sort());
  });

  it("round-trips every searched id through get_event", async () => {
    const search = searchEventsMcpOutputSchema.parse(
      (await client.callTool({ name: "search_events", arguments: {} }))
        .structuredContent,
    );
    for (const { id } of search.events) {
      const result = await client.callTool({
        name: "get_event",
        arguments: { id },
      });
      expect(result.structuredContent).toMatchObject({ event: { id } });
    }
  });

  it("lists every snapshot source run, a page at a time, and configured feed", async () => {
    const runs = getEventsSnapshot().sourceRuns;
    const result = await client.callTool({
      name: "list_event_sources",
      arguments: { detail: "full", limit: 200 },
    });

    expect(result.structuredContent).toMatchObject({
      checkedAt: getEventsSnapshot().generatedAt,
      coverage: getEventsSnapshot().coverage,
      sources: runs.slice(0, 200),
      pagination: {
        limit: 200,
        cursor: null,
        nextCursor: runs.length > 200 ? "200" : null,
        totalSources: runs.length,
      },
    });
    expect(
      z
        .object({ feeds: z.array(z.object({ id: z.string() })) })
        .parse(result.structuredContent)
        .feeds.map((feed) => feed.id),
    ).toEqual(EVENT_FEEDS.map((feed) => feed.id));
  });
});

describe("get_event_history", () => {
  it("reports a host's record from observed dates, with past-only programs", async () => {
    const snapshot = getEventsSnapshot();
    const host = snapshot.events[0]!.host;
    const demoDay = (id: string, date: string) => ({
      id,
      date,
      sourceKey: `${host.toLowerCase()}|demo day`,
      host,
      name: "Demo Day",
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const historyClient = new Client({
      name: "history-test",
      version: "1.0.0",
    });
    await Promise.all([
      createEventsMcpServer({
        snapshot: { ...snapshot, events: [] },
        today: () => "2026-01-01",
        past: [
          demoDay("demo-day-2025-06-12", "2025-06-12"),
          demoDay("demo-day-2025-03-13", "2025-03-13"),
        ],
      }).connect(serverTransport),
      historyClient.connect(clientTransport),
    ]);
    await historyClient.listTools();
    const result = await historyClient.callTool({
      name: "get_event_history",
      arguments: { host: host.toUpperCase() },
    });
    const output = getEventHistoryMcpOutputSchema.parse(
      result.structuredContent,
    );
    expect(output.history).toMatchObject({
      host,
      pastCount: 2,
      upcomingCount: 0,
      firstDate: "2025-03-13",
      nextDate: null,
      everyMonth: null,
      summary:
        "2 past events on record since March 2025. Last on Jun 12, 2025; no date is listed now.",
      series: [{ name: "Demo Day", pastCount: 2, detailUrl: null }],
    });
    expect(output.guidance.record).toContain("on record");

    const missing = await historyClient.callTool({
      name: "get_event_history",
      arguments: { host: "Nobody Anywhere" },
    });
    expect(missing.structuredContent).toMatchObject({ history: null });
    await historyClient.close();
  });
});

describe("requestedVenueSlug", () => {
  it("answers a known venue's other name with its page's slug", () => {
    expect(requestedVenueSlug("Kenmore Branch Library")).toBe(
      "kenmore-library",
    );
    expect(requestedVenueSlug("Kenmore Library")).toBe("kenmore-library");
  });

  it("keeps a slug from a venue page address", () => {
    expect(
      requestedVenueSlug("https://buffaloprojects.com/events/venue/some-hall"),
    ).toBe("some-hall");
  });
});
