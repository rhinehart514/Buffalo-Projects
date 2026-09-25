import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { EventSourceRecord } from "@/events/schema";

const { mockVerifyOrganization, mockReserveOrganizationQuery, mockRateLimit } =
  vi.hoisted(() => ({
    mockVerifyOrganization: vi.fn(),
    mockReserveOrganizationQuery: vi.fn(),
    mockRateLimit: vi.fn(),
  }));

function record(
  overrides: Partial<EventSourceRecord> & Pick<EventSourceRecord, "id">,
): EventSourceRecord {
  return {
    name: "Event",
    eventFamily: "TechBuffalo",
    type: "tech community event",
    status: "upcoming",
    dateOrCadence: "2026-10-08",
    host: "TechBuffalo",
    venue: "Seneca One, Buffalo",
    audience: "WNY technology professionals",
    sourceUrl: "https://luma.com/techbuffalo-ai",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: null,
    isRecurring: false,
    feedId: "luma-techbuffalo",
    ...overrides,
  };
}

vi.mock("@/events/publicIndex", async () => {
  const { buildPublishedEventsSnapshot } = await import("@/events/pipeline");
  return {
    EVENTS_SNAPSHOT: buildPublishedEventsSnapshot(
      [
        record({ id: "ai-builders-night", name: "AI Builders Night" }),
        record({
          id: "pitch-night",
          name: "Founder Pitch Night",
          eventFamily: "43North events",
          type: "pitch competition",
          dateOrCadence: "2026-10-05; 2026-11-17",
          host: "43North",
          venue: "Online",
          audience: "founders",
          sourceUrl: "https://luma.com/43north-pitch",
          feedId: "luma-43north",
        }),
        record({
          id: "rust-meetup",
          name: "Buffalo Rust Meetup",
          eventFamily: "Buffalo Rust Meetup",
          type: "programming language meetup",
          dateOrCadence: "2026-12-03",
          host: "Buffalo Rust Meetup",
          audience: "Rust developers",
          sourceUrl: "https://www.meetup.com/buffalo-rust-meetup/events/1/",
          feedId: "meetup-buffalo-rust-meetup",
        }),
        record({
          id: "past-hackathon",
          name: "Past Hackathon",
          type: "hackathon",
          dateOrCadence: "2026-09-01",
          sourceUrl: "https://luma.com/past-hackathon",
        }),
      ],
      { generatedAt: "2026-09-25T12:00:00.000Z", today: "2026-09-25" },
    ),
  };
});

vi.mock("@/services/discoveryOrgService", () => ({
  verifyDiscoveryOrgRequest: mockVerifyOrganization,
  reserveDiscoveryOrgQuery: mockReserveOrganizationQuery,
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: mockRateLimit,
}));

import { GET, OPTIONS, POST } from "./route";

import { publicJsonSchema } from "@/composition/publicSchemas";

function mcpRequest(body: Record<string, unknown>, token?: string) {
  const headers = new Headers({
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
  });
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return new Request("https://buffaloprojects.com/api/events/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", ...body }),
  });
}

async function callTool(name: string, args: Record<string, unknown> = {}) {
  const response = await POST(
    mcpRequest({
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as {
    result: {
      isError?: boolean;
      content: { text: string }[];
      structuredContent: Record<string, unknown> & {
        events: {
          id: string;
          nextDate: string | null;
          detailUrl: string;
          [key: string]: unknown;
        }[];
        pagination: {
          offset: number;
          limit: number;
          nextOffset: number | null;
          totalMatching: number;
        };
      };
    };
  };
  return body.result;
}

async function searchIds(args: Record<string, unknown> = {}) {
  const result = await callTool("search_events", args);
  return result.structuredContent.events.map((event) => event.id);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-10T15:00:00.000Z"));
  mockVerifyOrganization.mockResolvedValue(null);
  mockReserveOrganizationQuery.mockResolvedValue({ ok: true });
  mockRateLimit.mockResolvedValue({ allowed: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("/api/events/mcp", () => {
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
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(body.result.serverInfo.name).toBe("buffalo-events");
    expect(body.result.instructions).toContain(
      "https://buffaloprojects.com/schemas/event.json",
    );
  });

  it("lists read-only event tools with input and output schemas", async () => {
    const response = await POST(
      mcpRequest({ id: 2, method: "tools/list", params: {} }),
    );
    const body = (await response.json()) as {
      result: {
        tools: {
          name: string;
          annotations: { readOnlyHint: boolean; destructiveHint: boolean };
          inputSchema: { properties?: Record<string, unknown> };
          outputSchema?: { properties: Record<string, unknown> };
        }[];
      };
    };
    const tools = body.result.tools;

    expect(tools.map((tool) => tool.name)).toEqual([
      "search_events",
      "get_event",
      "list_event_sources",
    ]);
    for (const tool of tools) {
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.annotations.destructiveHint).toBe(false);
      expect(tool.outputSchema).toBeDefined();
    }
    expect(Object.keys(tools[0]!.inputSchema.properties ?? {})).toEqual([
      "query",
      "from",
      "to",
      "host",
      "type",
      "offset",
      "limit",
    ]);
    expect(tools[0]!.outputSchema!.properties).toHaveProperty("events");
    expect(tools[1]!.outputSchema!.properties).toHaveProperty("event");
  });

  it("returns upcoming events soonest first by default", async () => {
    const result = await callTool("search_events");
    const { events, pagination } = result.structuredContent;

    // ai-builders-night (Oct 8) is past on Oct 10; pitch-night's Oct 5 is
    // skipped for its Nov 17 occurrence.
    expect(events.map((event) => [event.id, event.nextDate])).toEqual([
      ["pitch-night", "2026-11-17"],
      ["rust-meetup", "2026-12-03"],
    ]);
    expect(pagination).toEqual({
      offset: 0,
      limit: 10,
      nextOffset: null,
      totalMatching: 2,
    });
    expect(result.structuredContent["coverage"]).toEqual({
      generatedAt: "2026-09-25T12:00:00.000Z",
      publishedEventCount: 3,
      from: "2026-10-10",
      to: null,
    });
    expect(events[0]).toMatchObject({
      name: "Founder Pitch Night",
      detailUrl: "https://buffaloprojects.com/events/pitch-night",
      sourceUrl: "https://luma.com/43north-pitch",
      dateOrCadence: "2026-10-05; 2026-11-17",
      checkedAt: "2026-09-25T12:00:00.000Z",
      organization: { name: "43North" },
    });
    expect(result.structuredContent["guidance"]).toMatchObject({
      organizerAuthority: expect.stringContaining("organizer remains"),
      programming: expect.stringContaining("never registers anyone"),
    });
    expect(JSON.parse(result.content[0]!.text)).toEqual(
      result.structuredContent,
    );
  });

  it("filters by a date range", async () => {
    expect(await searchIds({ from: "2026-10-01", to: "2026-10-31" })).toEqual([
      "pitch-night",
      "ai-builders-night",
    ]);
    const result = await callTool("search_events", {
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(result.structuredContent.events).toEqual([
      expect.objectContaining({ id: "pitch-night", nextDate: "2026-11-17" }),
    ]);
  });

  it("filters by words, host, and type", async () => {
    expect(await searchIds({ query: "rust developers" })).toEqual([
      "rust-meetup",
    ]);
    expect(await searchIds({ query: "rust founders" })).toEqual([]);
    expect(await searchIds({ host: "43north", from: "2026-10-01" })).toEqual([
      "pitch-night",
    ]);
    expect(await searchIds({ type: "Meetup" })).toEqual(["rust-meetup"]);
  });

  it("pages with offset and limit", async () => {
    const first = await callTool("search_events", {
      from: "2026-10-01",
      limit: 2,
    });
    expect(first.structuredContent.events.map((event) => event.id)).toEqual([
      "pitch-night",
      "ai-builders-night",
    ]);
    expect(first.structuredContent.pagination).toMatchObject({
      nextOffset: 2,
      totalMatching: 3,
    });

    expect(
      await searchIds({ from: "2026-10-01", offset: 2, limit: 2 }),
    ).toEqual(["rust-meetup"]);
  });

  it("rejects personal data, unknown fields, and inverted date ranges", async () => {
    for (const args of [
      { query: "meetup", attendeeName: "Private Person" },
      { from: "2026-11-01", to: "2026-10-01" },
      { from: "next week" },
      { limit: 500 },
    ]) {
      const result = await callTool("search_events", args);
      expect(result.isError).toBe(true);
    }
  });

  it("returns events that satisfy the published event JSON Schema", async () => {
    const validator = z.fromJSONSchema(publicJsonSchema("event.json")!);
    const result = await callTool("search_events", { from: "2026-10-01" });

    expect(result.structuredContent.events).toHaveLength(3);
    for (const event of result.structuredContent.events) {
      expect(validator.safeParse(event).success).toBe(true);
    }
  });

  it("gets one event by id and reports a missing id without failing", async () => {
    const found = await callTool("get_event", { id: "rust-meetup" });
    expect(found.structuredContent["event"]).toMatchObject({
      id: "rust-meetup",
      nextDate: "2026-12-03",
      detailUrl: "https://buffaloprojects.com/events/rust-meetup",
    });

    const missing = await callTool("get_event", { id: "past-hackathon" });
    expect(missing.isError).toBeFalsy();
    expect(missing.structuredContent["event"]).toBeNull();
    expect(missing.content[0]!.text).toBe(
      "No published event matched that ID.",
    );
  });

  it("lists source runs and the feeds Buffalo Projects reads", async () => {
    const result = await callTool("list_event_sources");
    const content = result.structuredContent as unknown as {
      checkedAt: string;
      coverage: { publishedEventCount: number; inactiveRecordCount: number };
      sources: { organization: string; collector: string; status: string }[];
      feeds: Record<string, unknown>[];
    };

    expect(content.checkedAt).toBe("2026-09-25T12:00:00.000Z");
    expect(content.coverage).toMatchObject({
      publishedEventCount: 3,
      inactiveRecordCount: 1,
    });
    expect(content.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          organization: "43North",
          collector: "feed:luma-43north",
          status: "healthy",
        }),
      ]),
    );
    expect(content.feeds).toContainEqual({
      id: "luma-techbuffalo",
      organization: "TechBuffalo",
      format: "ics",
      url: "https://api.lu.ma/ics/get?entity=calendar&id=cal-TyteaMcDPJRH2TO",
    });
    expect(content.feeds.every((feed) => !("allowedHosts" in feed))).toBe(true);
  });

  it("scopes organization keys to their own rate limit and reserves quota", async () => {
    mockVerifyOrganization.mockResolvedValue({
      orgId: "org-1",
      org: { queryCount: 2, queryLimit: 100 },
    });

    const response = await POST(
      mcpRequest(
        {
          id: 5,
          method: "tools/call",
          params: { name: "search_events", arguments: {} },
        },
        "bd_live_partner",
      ),
    );

    expect(response.status).toBe(200);
    expect(mockRateLimit).toHaveBeenCalledWith(
      expect.any(Request),
      "events-mcp:org-1",
    );
    expect(mockReserveOrganizationQuery).toHaveBeenCalledWith("org-1");
  });

  it("refuses an invalid key and an exhausted quota", async () => {
    const invalid = await POST(
      mcpRequest(
        { id: 6, method: "tools/call", params: { name: "search_events" } },
        "bd_live_wrong",
      ),
    );
    expect(invalid.status).toBe(401);

    mockVerifyOrganization.mockResolvedValue({
      orgId: "org-1",
      org: { queryCount: 100, queryLimit: 100 },
    });
    mockReserveOrganizationQuery.mockResolvedValue({
      ok: false,
      reason: "quota-exceeded",
    });
    const exhausted = await POST(
      mcpRequest(
        { id: 7, method: "tools/call", params: { name: "search_events" } },
        "bd_live_partner",
      ),
    );
    expect(exhausted.status).toBe(429);
  });

  it("describes free access over GET and answers CORS preflight", async () => {
    const response = GET(
      new Request("https://buffaloprojects.com/api/events/mcp"),
    );
    const body = await response.json();

    expect(body.name).toBe("Buffalo Events MCP");
    expect(body.endpoint).toBe("https://buffaloprojects.com/api/events/mcp");
    expect(body.authentication.required).toBe(false);
    expect(body.tools).toEqual([
      "search_events",
      "get_event",
      "list_event_sources",
    ]);
    expect(OPTIONS().status).toBe(204);
  });
});
