import { searchEventsMcpInputSchema } from "@buffalo/schema";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { bundledEventContext } from "@/test/publishedReads";
import { offer } from "@/test/capabilityMcp";
import { eventsCapabilities } from "@/events/capability";
import { todayIso } from "@/time/buffaloDate";
import { publicJsonSchema } from "@/composition/publicSchemas";
import { EVENT_FEEDS } from "@/events/feeds";
import { weekendPicksNow } from "@/events/weekendPicks";
import {
  getEventMcpOutputSchema,
  requestedVenueSlug,
  searchAgentEvents,
  searchEventsMcpOutputSchema,
  type EventsReadOptions,
  type SearchEventsInput,
} from "@/events/agentEvents";

/** The Events tools alone, as /mcp registers them. */
function createEventsMcpServer(options?: EventsReadOptions) {
  const server = new McpServer({ name: "events-test", version: "0.0.0" });
  offer(server, Object.values(eventsCapabilities(options)), {
    today: options?.today?.() ?? todayIso(),
  });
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
      bundledEventContext().snapshot.events.length,
    );
    for (const event of output.events) {
      expect(validator.safeParse(event).success).toBe(true);
    }
    const dates = output.events.map((event) => event.nextDate ?? "");
    expect(dates).toEqual([...dates].sort());
  });

  it("still lists tonight's events after midnight UTC", async () => {
    const tonight = {
      ...bundledEventContext().snapshot.events[0]!,
      id: "late-show",
      name: "Late Show",
      occurrenceDates: ["2026-12-30"],
    };
    // 8:30 PM on December 30 in Buffalo.
    vi.useFakeTimers({ now: new Date("2026-12-31T01:30:00Z") });
    try {
      const { coverage, events } = await searchAgentEvents(
        searchEventsMcpInputSchema.parse({}),
        { snapshot: { ...bundledEventContext().snapshot, events: [tonight] } },
      );
      expect(coverage.from).toBe("2026-12-30");
      expect(events.map(({ id }) => id)).toEqual(["late-show"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("says what to drop and shows the closest events when nothing matches", async () => {
    const tech = {
      ...bundledEventContext().snapshot.events[0]!,
      id: "rust-night",
      name: "Rust Night",
      type: "developer meetup",
      occurrenceDates: ["2026-12-30"],
    };
    const snapshot = { ...bundledEventContext().snapshot, events: [tech] };
    const find = async (args: Partial<SearchEventsInput>) =>
      searchAgentEvents(
        searchEventsMcpInputSchema.parse({ from: "2026-12-22", ...args }),
        { snapshot },
      );
    const none = await find({ query: "hackathon for beginners" });
    expect(none.events).toEqual([]);
    expect(none.noMatch).toMatchObject({
      without: [{ filter: "query", matching: 1 }],
      closest: { search: { topic: ["tech"] }, matching: 1 },
      note: expect.stringContaining("not what was asked for"),
    });
    expect(none.noMatch?.closest?.events[0]?.id).toBe("rust-night");
    // Filler in the words is not a reason to find nothing.
    expect(
      (await find({ query: "the night for rust" })).noMatch?.closest?.search,
    ).toEqual({ query: "night rust" });
    expect((await find({ query: "rust" })).noMatch).toBeUndefined();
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
    const runs = bundledEventContext().snapshot.sourceRuns;
    const result = await client.callTool({
      name: "list_event_sources",
      arguments: { detail: "full", limit: 200 },
    });

    expect(result.structuredContent).toMatchObject({
      checkedAt: bundledEventContext().snapshot.generatedAt,
      coverage: bundledEventContext().snapshot.coverage,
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

describe("search_events with picks", () => {
  it("answers the same short list as /weekend", async () => {
    const { snapshot: bundled } = bundledEventContext();
    const day = "2027-01-04";
    const on = (id: string, venue: string, dateOrCadence: string) => ({
      ...bundled.events[0]!,
      id,
      name: id,
      venue,
      description: "A band plays.",
      isRecurring: false,
      dateOrCadence,
      occurrenceDates: ["2027-01-08"],
    });
    const snapshot = {
      ...bundled,
      events: [
        on("show", "A Hall", "2027-01-08 7:00 PM"),
        on("no-time", "B Hall", "2027-01-08"),
      ],
    };
    const picked = weekendPicksNow(snapshot.events, day).days.flatMap(
      ({ picks }) => picks.map(({ event }) => event.id),
    );
    expect(picked).toEqual(["show"]);
    const answer = await searchAgentEvents(
      searchEventsMcpInputSchema.parse({ picks: "weekend", limit: 20 }),
      { snapshot, today: () => day },
    );
    expect(answer.events.map(({ id }) => id).sort()).toEqual(picked.sort());
  });
});

describe("get_event with history", () => {
  it("reports a host's record from observed dates, and only when asked", async () => {
    const snapshot = bundledEventContext().snapshot;
    const listed = snapshot.events[0]!;
    const host = listed.host;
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
        snapshot: { ...snapshot, events: [listed] },
        today: () => "2026-01-01",
        past: [
          demoDay("demo-day-2025-06-12", "2025-06-12"),
          demoDay("demo-day-2025-03-13", "2025-03-13"),
        ],
      }).connect(serverTransport),
      historyClient.connect(clientTransport),
    ]);
    await historyClient.listTools();
    const plain = await historyClient.callTool({
      name: "get_event",
      arguments: { id: listed.id },
    });
    const plainOutput = getEventMcpOutputSchema.parse(plain.structuredContent);
    expect(plainOutput.event?.id).toBe(listed.id);
    expect(plainOutput.history).toBeUndefined();

    // The event's own host is read unless another is named.
    const result = await historyClient.callTool({
      name: "get_event",
      arguments: { id: listed.id, history: true, host: host.toUpperCase() },
    });
    const output = getEventMcpOutputSchema.parse(result.structuredContent);
    expect(output.event?.id).toBe(listed.id);
    expect(output.history?.record).toMatchObject({
      host,
      pastCount: 2,
      firstDate: "2025-03-13",
      everyMonth: null,
      series: expect.arrayContaining([
        expect.objectContaining({ name: "Demo Day", pastCount: 2 }),
      ]),
    });
    expect(output.history?.note).toContain("on record");

    const missing = await historyClient.callTool({
      name: "get_event",
      arguments: { id: listed.id, history: true, host: "Nobody Anywhere" },
    });
    expect(missing.structuredContent).toMatchObject({
      history: { record: null },
    });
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
