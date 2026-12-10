// @vitest-environment node
// The route bounds the body by rebuilding the Request; jsdom's AbortSignal is
// not the one Node's Request accepts.

import type { searchEventsMcpInputSchema } from "@buffalo/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { eventsMcpRouteOptions } from "./options";
import * as deployedRoute from "./route";

import { createPublicDataMcpRoute } from "@/composition/publicDataMcpRoute";
import { publicJsonSchema } from "@/composition/publicSchemas";
import {
  getEventMcpOutputSchema,
  listEventSourcesMcpOutputSchema,
  searchEventsMcpOutputSchema,
  createEventsMcpServer,
} from "@/events/mcp";
import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import type { EventSourceRecord } from "@/events/schema";
import { todayIso } from "@/time/buffaloDate";

const {
  mockVerifyOrganization,
  mockReserveOrganizationQuery,
  mockRateLimit,
  mockLimitIp,
} = vi.hoisted(() => ({
  mockVerifyOrganization: vi.fn(),
  mockReserveOrganizationQuery: vi.fn(),
  mockRateLimit: vi.fn(),
  mockLimitIp: vi.fn(),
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

const snapshot = buildPublishedEventsSnapshot(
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
);

const { GET, OPTIONS, POST } = createPublicDataMcpRoute(
  {
    ...eventsMcpRouteOptions,
    createServer: () =>
      createEventsMcpServer({ snapshot, today: () => todayIso() }),
  },
  {
    verifyOrganization: mockVerifyOrganization,
    reserveOrganizationQuery: mockReserveOrganizationQuery,
    rateLimit: mockRateLimit,
    limitIp: mockLimitIp,
  },
);

const rpcRequestSchema = z.object({
  id: z.number(),
  method: z.string(),
  params: z.json().optional(),
});
const toolResultSchema = z.object({
  isError: z.boolean().optional(),
  content: z.array(z.object({ text: z.string() })),
  structuredContent: z.json().optional(),
});
type ToolArgs = z.input<typeof searchEventsMcpInputSchema> & {
  id?: string;
  attendeeName?: string;
};

function mcpRequest(body: z.input<typeof rpcRequestSchema>, token?: string) {
  const payload = rpcRequestSchema.parse(body);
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
    body: JSON.stringify({ jsonrpc: "2.0", ...payload }),
  });
}

async function callTool(name: string, args: ToolArgs = {}) {
  const response = await POST(
    mcpRequest({
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  );
  expect(response.status).toBe(200);
  const body = z
    .object({ result: toolResultSchema })
    .parse(await response.json());
  return body.result;
}

async function searchTool(args: ToolArgs = {}) {
  const result = await callTool("search_events", args);
  return {
    ...result,
    structuredContent: searchEventsMcpOutputSchema.parse(
      result.structuredContent,
    ),
  };
}

async function searchIds(args: ToolArgs = {}) {
  const result = await searchTool(args);
  return result.structuredContent.events.map((event) => event.id);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-10T15:00:00.000Z"));
  mockVerifyOrganization.mockResolvedValue(null);
  mockReserveOrganizationQuery.mockResolvedValue({ ok: true });
  mockRateLimit.mockResolvedValue({ allowed: true });
  mockLimitIp.mockResolvedValue({ allowed: true });
});

describe("/api/events/mcp abuse limits", () => {
  it("limits by IP before looking up an organization key", async () => {
    mockLimitIp.mockResolvedValueOnce({
      allowed: false,
      response: Response.json({ code: "RATE_LIMITED" }, { status: 429 }),
    });

    const response = await POST(
      mcpRequest(
        { id: 1, method: "tools/call", params: { name: "search_events" } },
        "bd_live_partner",
      ),
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(mockVerifyOrganization).not.toHaveBeenCalled();
  });

  it("refuses a body over 64 KB before key lookup", async () => {
    const response = await POST(
      new Request("https://buffaloprojects.com/api/events/mcp", {
        method: "POST",
        headers: {
          Authorization: "Bearer bd_live_partner",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", pad: "x".repeat(70_000) }),
      }),
    );

    expect(response.status).toBe(413);
    expect(mockVerifyOrganization).not.toHaveBeenCalled();
  });

  it("does not put anonymous connectors on the 10/min default limiter", async () => {
    const response = await POST(
      mcpRequest({
        id: 2,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "chatgpt", version: "1" },
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(mockLimitIp).toHaveBeenCalledOnce();
    expect(mockRateLimit).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("/api/events/mcp", () => {
  it("binds the deployed route to the read-only Events MCP contract", async () => {
    const server = eventsMcpRouteOptions.createServer();
    expect(server).toHaveProperty("connect");

    const response = deployedRoute.GET(
      new Request("https://buffaloprojects.com/api/events/mcp"),
    );
    expect((await response.json()).tools).toEqual(eventsMcpRouteOptions.tools);
    expect(deployedRoute.OPTIONS().status).toBe(204);
    expect(deployedRoute.POST).toBeInstanceOf(Function);
  });

  it("rejects batched tool calls before rate limiting or dispatch", async () => {
    const response = await POST(
      new Request("https://buffaloprojects.com/api/events/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          {
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "search_events" },
          },
        ]),
      }),
    );
    const payload = z
      .object({ error: z.object({ code: z.number() }) })
      .parse(await response.json());
    expect(response.status).toBe(400);
    expect(payload.error.code).toBe(-32600);
    expect(mockRateLimit).not.toHaveBeenCalled();
    expect(mockReserveOrganizationQuery).not.toHaveBeenCalled();
  });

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
    const body = z
      .object({
        result: z.object({
          tools: z.array(
            z.object({
              name: z.string(),
              annotations: z.object({
                readOnlyHint: z.boolean(),
                destructiveHint: z.boolean(),
              }),
              inputSchema: z.object({
                properties: z.record(z.string(), z.json()).optional(),
              }),
              outputSchema: z
                .object({ properties: z.record(z.string(), z.json()) })
                .optional(),
            }),
          ),
        }),
      })
      .parse(await response.json());
    const tools = body.result.tools;

    expect(tools.map((tool) => tool.name)).toEqual([
      "search_events",
      "get_event",
      "get_event_history",
      "list_event_sources",
      "get_buffalo_projects_vision",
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
      "venue",
      "type",
      "topic",
      "offset",
      "limit",
      "detail",
    ]);
    expect(tools[0]!.outputSchema!.properties).toHaveProperty("events");
    expect(tools[1]!.outputSchema!.properties).toHaveProperty("event");
  });

  it("returns upcoming events soonest first by default", async () => {
    const result = await searchTool();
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
      detailUrl: "https://buffaloprojects.com/events/pitch-night?via=mcp",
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
    const result = await searchTool({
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
    const first = await searchTool({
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
      { topic: ["parties"] },
    ]) {
      const result = await callTool("search_events", args);
      expect(result.isError).toBe(true);
    }
  });

  it("caps an oversized limit instead of rejecting it", async () => {
    const result = await searchTool({ from: "2026-10-01", limit: 500 });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent.pagination.limit).toBe(50);
  });

  it("returns events that satisfy the published event JSON Schema", async () => {
    const validator = z.fromJSONSchema(publicJsonSchema("event.json")!);
    const result = await searchTool({ from: "2026-10-01", detail: "full" });

    expect(result.structuredContent.events).toHaveLength(3);
    for (const event of result.structuredContent.events) {
      expect(validator.safeParse(event).success).toBe(true);
    }
  });

  it("gets one event by id and reports a missing id without failing", async () => {
    const found = await callTool("get_event", { id: "rust-meetup" });
    const foundContent = getEventMcpOutputSchema.parse(found.structuredContent);
    expect(foundContent.event).toMatchObject({
      id: "rust-meetup",
      nextDate: "2026-12-03",
      detailUrl: "https://buffaloprojects.com/events/rust-meetup?via=mcp",
    });

    const missing = await callTool("get_event", { id: "past-hackathon" });
    expect(missing.isError).toBeFalsy();
    expect(
      getEventMcpOutputSchema.parse(missing.structuredContent).event,
    ).toBeNull();
    expect(missing.content[0]!.text).toBe(
      "No published event matched that ID.",
    );
  });

  it("lists source runs and the feeds Buffalo Projects reads", async () => {
    const result = await callTool("list_event_sources", { detail: "full" });
    const content = listEventSourcesMcpOutputSchema.parse(
      result.structuredContent,
    );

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

  it("advertises the canonical endpoint, never the container address behind the proxy", async () => {
    const body = await GET(
      new Request("https://0.0.0.0:8080/api/events/mcp"),
    ).json();
    expect(body.endpoint).toBe("https://buffaloprojects.com/api/events/mcp");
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
      "get_event_history",
      "list_event_sources",
      "get_buffalo_projects_vision",
    ]);
    expect(OPTIONS().status).toBe(204);
  });
});
