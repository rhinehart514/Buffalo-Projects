// @vitest-environment node

import { describe, expect, it } from "vitest";

import { handlePublicMcpRequest } from "./handler";
import { createPublicMcpServer } from "./publicServer";
import { PUBLIC_MCP_TOOLS, publicMcpServerCard } from "./serverCard";

import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import type { PublicMapItem } from "@/map/types";
import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import { createEventsMcpServer } from "@/events/mcp";
import { createJobsMcpServer } from "@/jobs/jobsMcpService";
import { FIXTURE_FUNDING_SNAPSHOT } from "@/funding/federal/__fixtures__/snapshot";

const today = "2026-10-13";
const reviewedAt = "2026-09-21T12:00:00.000Z";
const snapshot = buildPublishedEventsSnapshot(
  [
    {
      id: "fixture-build-night",
      name: "Build night",
      eventFamily: "Making",
      type: "workshop",
      status: "scheduled",
      dateOrCadence: "2026-10-13",
      host: "TechBuffalo",
      venue: "Fixture workshop",
      audience: "Builders",
      sourceUrl: "https://luma.com/fixture-build-night",
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate: null,
      isRecurring: false,
      feedId: "luma-techbuffalo",
    },
  ],
  { generatedAt: reviewedAt, today },
);
const eventOptions = { snapshot, today: () => today };

const organizationCard = (slug: string, name: string) => ({
  contractVersion: "2.0.0" as const,
  kind: "organization" as const,
  id: `organization:${slug}`,
  slug,
  name,
  summary: null,
  canonicalUrl: null,
  detailsUrl: `https://buffaloprojects.com/organizations/${slug}`,
  correctionUrl: null,
  sourceCount: 1,
  freshness: {
    status: "current" as const,
    observedAt: reviewedAt,
    explanation: "Fixture.",
  },
});
const organizations = [
  organizationCard("43north", "43North"),
  organizationCard("techbuffalo", "TechBuffalo"),
  organizationCard("launch-ny", "Launch NY"),
];

const discoveryEvent = (
  id: string,
  title: string,
  date: string,
  topics: readonly string[],
): PublicMapItem => ({
  id: `event:${id}`,
  kind: "event",
  objectType: "event",
  title,
  organization: "Hosted by Fixture host",
  summary: "Gathering. For everyone.",
  locationLabel: "Buffalo, NY",
  facts: [date],
  sourceName: "Fixture host",
  sourceUrl: `https://events.example.com/${id}`,
  detailPath: `/events/${id}`,
  image: null,
  markerImage: null,
  date,
  topics,
  freshnessLabel: "Host-published event",
  geometry: null,
});
const discoveryItems = [
  discoveryEvent("ai-night", "Applied AI happy hour", "2026-12-11", ["tech"]),
  discoveryEvent("rust", "Rust meetup", "2026-12-15", ["tech", "meetups"]),
  discoveryEvent("later", "Code and Coffee", "2026-12-28", ["tech"]),
  discoveryEvent("concert", "Holiday concert", "2026-12-12", ["music"]),
];

const publicReader: PublicNetworkMcpReader = {
  findOrganizations: async (input) =>
    organizations
      .filter((card) =>
        card.name.toLowerCase().includes((input.query ?? "").toLowerCase()),
      )
      .slice(0, input.limit),
  getOrganization: async () => null,
  listOrganizationActivity: async (input) => ({
    contractVersion: "2.0.0",
    organizationId: input.organizationId,
    jobs: [],
    events: [],
  }),
};

interface ToolCallParameters {
  readonly name: string;
  readonly arguments?: {
    readonly request?: string;
    readonly kinds?: readonly string[];
    readonly detail?: string;
    readonly cursor?: string;
    readonly idOrSlug?: string;
    readonly organizationId?: string;
    readonly place?: string;
    readonly team?: number;
    readonly age?: number;
    readonly raised?: string;
    readonly id?: string;
    readonly query?: string;
    readonly from?: string;
    readonly to?: string;
    readonly limit?: number;
    readonly wnyRecord?: string;
    readonly by?: string;
    readonly address?: string;
    // Deliberately invalid input used to prove the public schema rejects it.
    readonly resume?: string;
  };
}

type ServerKind = "public" | "jobs" | "events";

// The check reads a fake internet: one site, resolving to a public address.
const checkFetch: typeof fetch = async (input) =>
  String(input) === "https://tool.example/"
    ? new Response(
        "<html><head><title>Tool</title><meta name='description' content='A tool'></head></html>",
        { status: 200, headers: { "Content-Type": "text/html" } },
      )
    : new Response("", { status: 404 });
const projectCheck = {
  fetcher: checkFetch,
  resolve: async (host: string) =>
    host === "inside.example" ? ["10.0.0.9"] : ["93.184.216.34"],
  certificateDaysLeft: async () => 40,
  now: () => new Date("2026-12-06T15:00:00.000Z"),
};
interface InitializeParameters {
  readonly protocolVersion: string;
  readonly capabilities: object;
  readonly clientInfo: { readonly name: string; readonly version: string };
}

async function post(
  method: string,
  params?: ToolCallParameters | InitializeParameters,
  kind: ServerKind = "public",
) {
  return handlePublicMcpRequest(
    new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    {
      enforceRateLimit: async () => ({ allowed: true }),
      createServer: {
        public: () =>
          createPublicMcpServer({
            publicReader,
            discoveryDependencies: {
              getItems: () => discoveryItems,
              jev: { run: null, spendBudget: async () => true },
              today: () => "2026-12-10",
            },
            events: eventOptions,
            federalFunding: {
              read: async () => FIXTURE_FUNDING_SNAPSHOT,
              today: () => "2026-12-06",
            },
            projectCheck,
          }),
        jobs: () => createJobsMcpServer(),
        events: () => createEventsMcpServer(eventOptions),
      }[kind],
    },
  );
}

const expectedTools = [...PUBLIC_MCP_TOOLS].sort();

describe("public MCP domain composition", () => {
  it("exposes nineteen read tools without authentication or private mutation", async () => {
    const response = await post("tools/list");
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(
      body.result.tools.map((tool: { name: string }) => tool.name).sort(),
    ).toEqual(expectedTools);
    expect(
      body.result.tools.every(
        (tool: {
          annotations: { readOnlyHint: boolean; destructiveHint: boolean };
        }) =>
          tool.annotations.readOnlyHint && !tool.annotations.destructiveHint,
      ),
    ).toBe(true);
  });
  it("preserves Jobs-only schemas and descriptions exactly", async () => {
    const combined = await (await post("tools/list")).json();
    const legacy = await (await post("tools/list", undefined, "jobs")).json();
    for (const tool of legacy.result.tools as Array<{ name: string }>) {
      expect(
        combined.result.tools.find(
          (item: { name: string }) => item.name === tool.name,
        ),
      ).toEqual(tool);
    }
  });
  it("returns the existing Jobs search result on either server", async () => {
    const params = { name: "search_jobs", arguments: { limit: 1 } };
    const combined = await (await post("tools/call", params)).json();
    const legacy = await (await post("tools/call", params, "jobs")).json();
    expect(combined.result.isError).not.toBe(true);
    expect(combined.result.structuredContent).toEqual(
      legacy.result.structuredContent,
    );
  });
  it("returns a null missing Job rather than fabricating an opening", async () => {
    const body = await (
      await post("tools/call", {
        name: "get_job",
        arguments: { id: "fixture-job-that-does-not-exist" },
      })
    ).json();
    expect(body.result.structuredContent.job).toBeNull();
  });
  it("preserves the Jobs source-list result", async () => {
    const params = { name: "list_job_sources", arguments: {} };
    const combined = await (await post("tools/call", params)).json();
    const legacy = await (await post("tools/call", params, "jobs")).json();
    expect(combined.result.structuredContent).toEqual(
      legacy.result.structuredContent,
    );
  });
  it("preserves Events-only schemas and descriptions exactly", async () => {
    const combined = await (await post("tools/list")).json();
    const eventsOnly = await (
      await post("tools/list", undefined, "events")
    ).json();
    for (const tool of eventsOnly.result.tools as Array<{ name: string }>) {
      expect(
        combined.result.tools.find(
          (item: { name: string }) => item.name === tool.name,
        ),
      ).toEqual(tool);
    }
  });
  it("returns the Events-only results for every Events read", async () => {
    for (const params of [
      { name: "search_events", arguments: { query: "build", to: today } },
      { name: "get_event", arguments: { id: "fixture-build-night" } },
      { name: "list_event_sources", arguments: {} },
    ]) {
      const combined = await (await post("tools/call", params)).json();
      const eventsOnly = await (
        await post("tools/call", params, "events")
      ).json();
      expect(combined.result.isError).not.toBe(true);
      expect(combined.result.structuredContent).toEqual(
        eventsOnly.result.structuredContent,
      );
    }
  });
  it("searches Events with the organizer source", async () => {
    const body = await (
      await post("tools/call", {
        name: "search_events",
        arguments: { query: "build", to: today },
      })
    ).json();
    expect(body.result.structuredContent.events[0]).toMatchObject({
      id: "fixture-build-night",
      nextDate: today,
      sourceUrl: "https://luma.com/fixture-build-night",
    });
  });
  it("returns null for a missing Event ID", async () => {
    const body = await (
      await post("tools/call", {
        name: "get_event",
        arguments: { id: "missing" },
      })
    ).json();
    expect(body.result.structuredContent.event).toBeNull();
  });
  it.each([
    { from: "2026-02-30" },
    { limit: 0 },
    { from: "2026-10-20", to: "2026-10-13" },
    { resume: "private material" },
  ])("rejects invalid or unsupported Event inputs: %j", async (args) => {
    const body = await (
      await post("tools/call", { name: "search_events", arguments: args })
    ).json();
    expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
  });
  it("does not add protected commands to the public server", async () => {
    const body = await (
      await post("tools/call", { name: "network_commit_change", arguments: {} })
    ).json();
    expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
  });
  it.each([
    "network_find_organization",
    "network_get_organization",
    "network_list_organization_activity",
    "network_get_space",
    "network_list_public_cohorts",
    "network_get_public_cohort",
    "network_resolve_canonical_identity",
  ])("no longer answers the retired tool %s", async (name) => {
    const body = await (
      await post("tools/call", { name, arguments: {} })
    ).json();
    expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
  });
  it("lists Organization activity as Jobs and Events only", async () => {
    const body = await (
      await post("tools/call", {
        name: "list_organization_activity",
        arguments: { organizationId: "organization:example" },
      })
    ).json();
    expect(body.result.structuredContent).toEqual({
      contractVersion: "2.0.0",
      organizationId: "organization:example",
      jobs: [],
      events: [],
    });
  });
});

describe("the vision tool as a first call", () => {
  it("names next calls that exist on this server with arguments it accepts", async () => {
    const list = await (await post("tools/list")).json();
    const tools = new Map<string, { inputSchema: { properties?: object } }>(
      list.result.tools.map(
        (tool: { name: string; inputSchema: { properties?: object } }) => [
          tool.name,
          tool,
        ],
      ),
    );
    const vision = await (
      await post("tools/call", {
        name: "get_buffalo_projects_vision",
        arguments: {},
      })
    ).json();
    const tryNext: {
      tool: string;
      arguments: ToolCallParameters["arguments"];
    }[] = vision.result.structuredContent.tryNext;
    expect(tryNext.length).toBeGreaterThan(0);
    for (const next of tryNext) {
      const properties = Object.keys(
        tools.get(next.tool)?.inputSchema.properties ?? {},
      );
      expect(properties.length).toBeGreaterThan(0);
      for (const key of Object.keys(next.arguments ?? {})) {
        expect(properties).toContain(key);
      }
      const called = await (
        await post("tools/call", { name: next.tool, arguments: next.arguments })
      ).json();
      expect(called.result?.isError ?? false).toBe(false);
    }
  });
});

describe("federal funding reads", () => {
  it("puts calls whose programs paid WNY small businesses first and drops passed deadlines", async () => {
    const body = await (
      await post("tools/call", {
        name: "find_funding_calls",
        arguments: { wnyRecord: "all" },
      })
    ).json();
    expect(body.result.isError).not.toBe(true);
    const { calls, total, coverage } = body.result.structuredContent;
    expect(calls.map((call: { id: string }) => call.id)).toEqual([
      "100",
      "101",
      "103",
    ]);
    expect(total).toBe(3);
    expect(calls[0].wnyRecord).toBe("small-business-wins");
    expect(coverage.page).toBe("https://buffaloprojects.com/funding#federal");
  });
  it("defaults to calls with a WNY track record", async () => {
    const body = await (
      await post("tools/call", { name: "find_funding_calls", arguments: {} })
    ).json();
    expect(
      body.result.structuredContent.calls.map(
        (call: { id: string }) => call.id,
      ),
    ).toEqual(["100", "101"]);
  });
  it("lists federal buyers by industry with SAM.gov links and the largest awards", async () => {
    const body = await (
      await post("tools/call", {
        name: "list_federal_buyers",
        arguments: { query: "computer" },
      })
    ).json();
    const structured = body.result.structuredContent;
    expect(structured.by).toBe("industry");
    expect(structured.buyers).toHaveLength(1);
    expect(structured.buyers[0].openSolicitationsUrl).toContain("sam.gov");
    expect(structured.largestAwards[0].recipient).toBe("FIXTURE SOFTWARE LLC");
  });
  it("rejects an unknown argument", async () => {
    const body = await (
      await post("tools/call", {
        name: "find_funding_calls",
        arguments: { resume: "no" },
      })
    ).json();
    expect(body.result?.isError ?? Boolean(body.error)).toBe(true);
  });
});

describe("checking a project by its address", () => {
  it("returns the Stage and sourced lines with no account, and stores nothing", async () => {
    const body = await (
      await post("tools/call", {
        name: "check_project_address",
        arguments: { address: "tool.example" },
      })
    ).json();
    const result = body.result.structuredContent;
    expect(result.status).toBe("checked");
    expect(result.stage).toMatchObject({
      word: "Live",
      proof: "answered just now",
      quiet: null,
      next: "Used next: someone opening it, or a visitor count",
    });
    expect(result.lines).toContainEqual({
      tone: "good",
      text: expect.stringMatching(/^Answers 200 in \d+ ms$/),
      source: "https://tool.example/",
    });
    expect(result.pageUrl).toBe(
      "https://buffaloprojects.com/check?address=https%3A%2F%2Ftool.example%2F&via=mcp",
    );
    expect(result.guidance.nightly).toContain("Continue with GitHub");
  });

  it("refuses an address that resolves inside a private network", async () => {
    const body = await (
      await post("tools/call", {
        name: "check_project_address",
        arguments: { address: "https://inside.example/admin" },
      })
    ).json();
    expect(body.result.structuredContent).toMatchObject({
      status: "refused",
      lines: [],
    });
  });
});

describe("issue 333: what the 12/10 protocol journey found", () => {
  it("gives initialize, the server card and server.json one name and version", async () => {
    const body = await (
      await post("initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "protocol-test", version: "1.0.0" },
      })
    ).json();
    const card = publicMcpServerCard();
    expect(body.result.serverInfo).toMatchObject({
      name: card.name,
      version: card.version,
    });
    expect(card.tools).toEqual([...PUBLIC_MCP_TOOLS]);
  });

  it("publishes a real input schema for show_buffalo_opportunities", async () => {
    const list = await (await post("tools/list")).json();
    const tool = list.result.tools.find(
      (item: { name: string }) => item.name === "show_buffalo_opportunities",
    );
    expect(Object.keys(tool.inputSchema.properties ?? {}).sort()).toEqual([
      "events",
      "jobs",
    ]);
    const empty = await (
      await post("tools/call", {
        name: "show_buffalo_opportunities",
        arguments: {},
      })
    ).json();
    expect(empty.result.isError).toBe(true);
    expect(empty.result.content[0].text).toContain("between 1 and 10");
  });

  it("pages Events sources in summary by default and in full on request", async () => {
    const first = await (
      await post("tools/call", { name: "list_event_sources", arguments: {} })
    ).json();
    const page = first.result.structuredContent;
    expect(page.pagination).toMatchObject({ limit: 50, cursor: null });
    expect(page.sources.length).toBeLessThanOrEqual(50);
    expect(page.sources[0]).not.toHaveProperty("collector");
    expect(first.result.content[0].text.length).toBeLessThan(100_000);

    const full = await (
      await post("tools/call", {
        name: "list_event_sources",
        arguments: { detail: "full", limit: 1 },
      })
    ).json();
    const fullPage = full.result.structuredContent;
    expect(fullPage.sources).toHaveLength(1);
    expect(fullPage.sources[0]).toHaveProperty("collector");
    if (fullPage.pagination.totalSources > 1) {
      expect(fullPage.pagination.nextCursor).toBe("1");
      const next = await (
        await post("tools/call", {
          name: "list_event_sources",
          arguments: { limit: 1, cursor: "1" },
        })
      ).json();
      expect(next.result.structuredContent.sources[0].sourceId).not.toBe(
        fullPage.sources[0].sourceId,
      );
    }
  });

  it("pages Jobs sources", async () => {
    const body = await (
      await post("tools/call", {
        name: "list_job_sources",
        arguments: { limit: 2 },
      })
    ).json();
    const result = body.result.structuredContent;
    expect(body.result.isError).not.toBe(true);
    expect(result.sources.length).toBeLessThanOrEqual(2);
    expect(result.pagination).toMatchObject({ limit: 2, cursor: null });
    expect(result.pagination.nextCursor).toBe(
      result.pagination.totalSources > 2 ? "2" : null,
    );
  });

  it("gives every event a Buffalo-local start and its time zone", async () => {
    const body = await (
      await post("tools/call", {
        name: "search_events",
        arguments: { query: "build", to: today },
      })
    ).json();
    expect(body.result.structuredContent.events[0]).toMatchObject({
      start: "2026-10-13",
      end: null,
      timeZone: "America/New_York",
    });
  });

  it("browses Organizations without a query and puts the data in the text", async () => {
    const body = await (
      await post("tools/call", {
        name: "find_organizations",
        arguments: { limit: 2 },
      })
    ).json();
    const result = body.result.structuredContent;
    expect(result.results.map((card: { slug: string }) => card.slug)).toEqual([
      "43north",
      "techbuffalo",
    ]);
    expect(result.pagination).toEqual({ limit: 2, nextCursor: "2" });
    expect(JSON.parse(body.result.content[0].text)).toEqual(result);

    const next = await (
      await post("tools/call", {
        name: "find_organizations",
        arguments: { limit: 2, cursor: "2" },
      })
    ).json();
    expect(next.result.structuredContent.results).toHaveLength(1);
    expect(next.result.structuredContent.pagination.nextCursor).toBeNull();

    for (const name of ["get_organization", "list_organization_activity"]) {
      const read = await (
        await post("tools/call", {
          name,
          arguments:
            name === "get_organization"
              ? { idOrSlug: "43north" }
              : { organizationId: "organization:43north" },
        })
      ).json();
      expect(JSON.parse(read.result.content[0].text)).toEqual(
        read.result.structuredContent,
      );
    }
  });

  it('finds this week\'s tech events for "tech meetups this week"', async () => {
    const body = await (
      await post("tools/call", {
        name: "find_what_matters",
        arguments: { request: "tech meetups this week", kinds: ["event"] },
      })
    ).json();
    const result = body.result.structuredContent;
    expect(
      result.results.map((item: { id: string }) => item.id).sort(),
    ).toEqual(["event:ai-night", "event:rust"]);
    expect(result.when).toMatchObject({ from: "2026-12-10", to: "2026-12-16" });
    expect(JSON.parse(body.result.content[0].text)).toEqual(result);
  });

  it("reads natural funding answers into the enums", async () => {
    const body = await (
      await post("tools/call", {
        name: "check_funding_fit",
        arguments: { place: "Buffalo", team: 4, age: 18, raised: "$500k" },
      })
    ).json();
    expect(body.result.isError).not.toBe(true);
    expect(body.result.structuredContent.understood).toEqual({
      place: "buffalo-city",
      team: "up-to-5",
      age: "under-4y",
      raised: "under-2m",
    });

    const unread = await (
      await post("tools/call", {
        name: "check_funding_fit",
        arguments: { place: "the moon" },
      })
    ).json();
    expect(unread.result.isError).toBe(true);
    expect(unread.result.content[0].text).toContain("buffalo-city");
  });
});
