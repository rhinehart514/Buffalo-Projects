// @vitest-environment node

import { describe, expect, it } from "vitest";

import { POST as eventsMcpPost } from "../../../app/api/events/mcp/route";
import {
  GET as jobsMcpGet,
  POST as jobsMcpPost,
} from "../../../app/api/jobs/mcp/route";

import { signedInMcp } from "@/test/signedInMcp";
import {
  createPublicMcpServer,
  type PublicMcpServerOptions,
} from "./publicServer";
import { PUBLIC_MCP_TOOLS, publicMcpServerCard } from "./serverCard";

import { isCreditedTool, resultCredit } from "@/adapters/mcp/credit";
import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import type { PublicMapItem } from "@/search/types";
import type { PublicOrganizationReader } from "@/organizations/publicAnswer";
import type { JobReporting } from "@/search/jobs/capability";
import { FIXTURE_FUNDING_SNAPSHOT } from "@/funding/federal/__fixtures__/snapshot";
import { publishedPayByRole, readPayByRole } from "@/citations/payByRole";
import { readIndustryEmployment } from "@/reports/industryAnswer";
import { citationOccupations } from "@/citations/live";
import { JOBS_EDITIONS, LATEST_JOBS_EDITION } from "@/reports/editions";
import { TECH_PULSE_EDITIONS } from "@/reports/techPulseEditions";
import { bundledProjection } from "@/test/publishedReads";
import { searchArtsAwards } from "@/publicRecords/arts";
import { readCityRecords } from "@/publicRecords/city/read";
import { socrataClient } from "@/publicRecords/socrata";
import { BUFFALO_HOST, BUFFALO_ZONING } from "@/publicRecords/sources";
import { uncachedRead } from "@/publicRecords/timedRead";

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

const publicReader: PublicOrganizationReader = {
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
    readonly trade?: string;
    readonly report?: string;
    readonly edition?: string;
    readonly role?: string;
    readonly period?: string;
    readonly offset?: number;
    readonly venue?: string;
    readonly coverageDetail?: string;
    readonly jobId?: string;
    readonly reason?: string;
    readonly employmentType?: string;
    readonly newSince?: string;
    readonly occupation?: string;
    // Deliberately invalid input used to prove the public schema rejects it.
    readonly resume?: string;
  };
}

/** report_job_issue's store and budget, replaced so no test writes a report. */
const jobReports: JobReporting = {
  limit: async () => null,
  findJob: () => null,
  save: async () => undefined,
  salt: () => "test-salt",
  now: () => new Date("2026-12-10T15:00:00.000Z"),
};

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

const at = "2026-12-10T15:00:00.000Z";
// The city and the state answer with invented rows; nothing reads the network.
const publicRecords: PublicMcpServerOptions["publicRecords"] = {
  lookUp: (query) =>
    readCityRecords(query, {
      buffalo: socrataClient(
        async (url) =>
          Response.json(
            url.includes("/api/views/")
              ? {}
              : url.includes(BUFFALO_ZONING.id)
                ? [{ street: "DELAWARE", hsenofr: "341", gcode: "N-1C" }]
                : [],
          ),
        { host: BUFFALO_HOST },
      ),
      read: uncachedRead,
      optedOut: () => false,
    }),
  findAwards: async (query) =>
    searchArtsAwards(
      { awards: [], checkedAt: at, updatedAt: at },
      query,
      () => false,
    ),
};
interface InitializeParameters {
  readonly protocolVersion: string;
  readonly capabilities: object;
  readonly clientInfo: { readonly name: string; readonly version: string };
}

async function post(
  method: string,
  params?: ToolCallParameters | InitializeParameters,
) {
  return signedInMcp(
    new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    {
      limitIp: async () => ({ allowed: true }),
      createServer: () =>
        createPublicMcpServer({
          publicReader,
          discoveryDependencies: {
            getItems: () => discoveryItems,
            jev: { run: null, spendBudget: async () => true },
            today: () => "2026-12-10",
          },
          from: "ip:test",
          jobs: { reports: jobReports },
          events: eventOptions,
          federalFunding: {
            read: async () => FIXTURE_FUNDING_SNAPSHOT,
            today: () => "2026-12-06",
          },
          projectCheck,
          publicRecords,
        }),
    },
  );
}

const expectedTools = [...PUBLIC_MCP_TOOLS].sort();

describe("public MCP domain composition", () => {
  it("lists every public tool without authentication, and only report_job_issue writes", async () => {
    const response = await post("tools/list");
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const tools: {
      name: string;
      annotations: { readOnlyHint: boolean; destructiveHint: boolean };
    }[] = body.result.tools;
    expect(tools.map((tool) => tool.name).sort()).toEqual(expectedTools);
    for (const tool of tools) {
      expect(tool.annotations.destructiveHint).toBe(false);
      expect(tool.annotations.readOnlyHint).toBe(
        tool.name !== "report_job_issue",
      );
    }
  });
  it("returns a Jobs search", async () => {
    const body = await (
      await post("tools/call", {
        name: "search_jobs",
        arguments: { limit: 1 },
      })
    ).json();
    expect(body.result.isError).not.toBe(true);
    expect(body.result.structuredContent.jobs.length).toBeLessThanOrEqual(1);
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
  it("answers the Jobs source list and every Events read", async () => {
    for (const params of [
      { name: "list_job_sources", arguments: {} },
      { name: "search_events", arguments: { query: "build", to: today } },
      { name: "get_event", arguments: { id: "fixture-build-night" } },
      { name: "list_event_sources", arguments: {} },
    ]) {
      const body = await (await post("tools/call", params)).json();
      expect(body.result.isError).not.toBe(true);
      expect(body.result.structuredContent).toBeTruthy();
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
  it.each([
    "list_organization_activity",
    "get_event_history",
    "get_funding_program",
    "list_federal_buyers",
    "get_occupation_figures",
    "buffalo.handoff_state",
  ])("no longer lists %s: its parent tool answers it (12/17)", async (name) => {
    const body = await (await post("tools/list")).json();
    expect(
      body.result.tools.map((tool: { name: string }) => tool.name),
    ).not.toContain(name);
  });
});

describe("one endpoint for every public tool (12/10)", () => {
  it("lists report_job_issue and the Organization tools, and no vision tool", async () => {
    const body = await (await post("tools/list")).json();
    const names: string[] = body.result.tools.map(
      (tool: { name: string }) => tool.name,
    );
    expect(names).toEqual(
      expect.arrayContaining([
        "report_job_issue",
        "find_organizations",
        "get_organization",
        "find_what_matters",
      ]),
    );
    expect(names).not.toContain("get_buffalo_projects_vision");
  });

  it("files a wrong-listing report on /mcp", async () => {
    const body = await (
      await post("tools/call", {
        name: "report_job_issue",
        arguments: { jobId: "no-such-job", reason: "closed" },
      })
    ).json();
    // The fake store knows no jobs, so the tool answers, and refuses.
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0].text).toContain("No published job matched");
  });

  it.each([
    ["/api/jobs/mcp", jobsMcpPost],
    ["/api/events/mcp", eventsMcpPost],
  ])("sends %s to /mcp with a 308 that keeps the POST", (path, handler) => {
    const response = handler(
      new Request(`https://buffaloprojects.com${path}?via=registry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe("/mcp?via=registry");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("sends a browser GET of the old Jobs address there too", () => {
    const response = jobsMcpGet(
      new Request("https://buffaloprojects.com/api/jobs/mcp"),
    );
    expect(response.status).toBe(308);
    expect(response.headers.get("Location")).toBe("/mcp");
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
        name: "find_funding_calls",
        arguments: { buyers: true, query: "computer" },
      })
    ).json();
    const structured = body.result.structuredContent.buyers;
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
      "https://buffaloprojects.com/projects?start=https%3A%2F%2Ftool.example%2F&via=mcp",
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
    // The mark and the site ride in serverInfo, so a chat app draws them
    // beside the connector and its calls.
    expect(body.result.serverInfo).toMatchObject({
      name: card.name,
      version: card.version,
      websiteUrl: card.websiteUrl,
      icons: card.icons,
    });
    expect(card.icons[0]?.src).toBe(
      "https://buffaloprojects.com/icons/icon-192.png",
    );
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

    for (const activity of [false, true]) {
      const read = await (
        await post("tools/call", {
          name: "get_organization",
          arguments: { idOrSlug: "43north", activity },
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
        arguments: { query: "tech meetups this week", kinds: ["event"] },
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

describe("reports, pay by role, venues and compact coverage", () => {
  async function call(
    name: string,
    args: ToolCallParameters["arguments"] = {},
  ) {
    return (await post("tools/call", { name, arguments: args })).json();
  }

  it("returns the newest jobs report edition with the page's numbers, period and sources", async () => {
    const body = await call("get_jobs_report");
    expect(body.result.isError).not.toBe(true);
    const result = body.result.structuredContent;
    expect(JSON.parse(body.result.content[0].text)).toEqual(result);
    expect(result.report).toBe("buffalo-jobs");
    expect(result.latest).toBe(true);
    expect(result.jobs).toMatchObject({
      edition: LATEST_JOBS_EDITION.edition,
      openings: LATEST_JOBS_EDITION.openings,
      employerCount: LATEST_JOBS_EDITION.employerCount,
      sourceCount: LATEST_JOBS_EDITION.sourceCount,
      period: {
        checkedFrom: LATEST_JOBS_EDITION.checkedFrom,
        checkedThrough: LATEST_JOBS_EDITION.checkedThrough,
      },
      pageUrl: `https://buffaloprojects.com/reports/buffalo-jobs/${LATEST_JOBS_EDITION.edition}?via=mcp`,
      csvUrl: `https://buffaloprojects.com/reports/${LATEST_JOBS_EDITION.slug}.csv`,
      pay: LATEST_JOBS_EDITION.pay,
    });
    expect(result.jobs.marketCoverage.estimate).toBe(true);
    expect(
      result.editions.map((entry: { edition: string }) => entry.edition),
    ).toEqual(JOBS_EDITIONS.map((entry) => entry.edition));
    expect(result.sources.length).toBeGreaterThan(0);
    // Aggregates only: no job rows are republished.
    expect(body.result.content[0].text).not.toContain("applicationUrl");
  });

  it("returns an older edition by month and null for a month with none", async () => {
    const oldest = JOBS_EDITIONS.at(-1)!;
    const older = (await call("get_jobs_report", { edition: oldest.edition }))
      .result.structuredContent;
    expect(older.jobs.edition).toBe(oldest.edition);
    expect(older.latest).toBe(JOBS_EDITIONS.length === 1);

    const missing = (await call("get_jobs_report", { edition: "2020-01" }))
      .result.structuredContent;
    expect(missing.jobs).toBeNull();
    expect(missing.editions.length).toBe(JOBS_EDITIONS.length);
  });

  it.each([{ edition: "2026-13" }, { report: "pulse" }, { resume: "no" }])(
    "rejects a malformed report request: %j",
    async (args) => {
      const body = await call("get_jobs_report", args);
      expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
    },
  );

  it("returns the newest WNY tech hiring edition, withholding thin pay medians", async () => {
    const latest = TECH_PULSE_EDITIONS[0]!;
    const body = await call("get_jobs_report", { report: "tech-hiring" });
    const result = body.result.structuredContent;
    expect(result.report).toBe("tech-hiring");
    expect(result.techHiring).toMatchObject({
      edition: latest.edition,
      kind: latest.kind,
      period: latest.period,
      sourceCount: latest.coverage.sources,
      employerCount: latest.coverage.employers.length,
    });
    expect(result.techHiring.all.active).toBe(latest.all.active);
    expect(result.techHiring.title).not.toMatch(/pulse/i);
    for (const group of result.techHiring.all.employers) {
      const disclosed = Math.round((group.disclosedShare ?? 0) * group.active);
      if (disclosed < 5) {
        expect(group.medianAnnual).toBeNull();
      }
    }
  });

  it("returns today's coverage by county and industry, and who is unread", async () => {
    const body = await call("get_jobs_report", { report: "coverage" });
    expect(body.result.isError).not.toBe(true);
    const { coverage, report, editions } = body.result.structuredContent;
    expect(report).toBe("coverage");
    expect(editions).toEqual([]);
    expect(coverage.counties).toHaveLength(8);
    expect(coverage.csvUrl).toBe(
      "https://buffaloprojects.com/data/jobs/coverage.csv",
    );
    for (const county of coverage.counties) {
      expect(county.expectedOpenings).toBeGreaterThan(0);
      expect(county.industries.length).toBe(coverage.industries.length);
    }
    const { total, unread } = coverage.employers;
    expect(
      unread.reduce(
        (sum: number, { employers }: { employers: number }) => sum + employers,
        total.read,
      ),
    ).toBe(total.employers);
  });

  it("describes the report tools without the old tech edition name", async () => {
    const list = await (await post("tools/list")).json();
    for (const name of ["get_jobs_report", "get_pay_by_role"]) {
      const tool = list.result.tools.find(
        (item: { name: string }) => item.name === name,
      );
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(JSON.stringify(tool)).not.toMatch(/pulse/i);
    }
  });

  it("returns posted pay by role as /jobs/pay computes it, filtered and paged", async () => {
    const body = await call("get_pay_by_role", { limit: 5 });
    expect(body.result.isError).not.toBe(true);
    const result = body.result.structuredContent;
    expect(JSON.parse(body.result.content[0].text)).toEqual(result);
    expect(result.pageUrl).toBe("https://buffaloprojects.com/jobs/pay?via=mcp");
    expect(result.minimumPostings).toBe(5);
    expect(result.rows.length).toBeLessThanOrEqual(5);
    expect(result).toEqual({
      ...publishedPayByRole({ limit: 5, offset: 0 }, bundledProjection()),
      credit: resultCredit("get_pay_by_role"),
    });
    for (const row of result.rows) {
      expect(row.postingsWithPay).toBeGreaterThanOrEqual(5);
      expect(row.lowestPosted).toBeLessThanOrEqual(row.typicalHigh);
      expect(row.typicalLow).toBeLessThanOrEqual(row.typicalHigh);
    }
    const first = result.rows[0];
    if (first) {
      const byRole = (
        await call("get_pay_by_role", {
          role: first.socCode,
          period: first.period,
        })
      ).result.structuredContent;
      expect(byRole.rows.length).toBeGreaterThan(0);
      expect(
        byRole.rows.every(
          (row: { socCode: string; period: string }) =>
            row.socCode === first.socCode && row.period === first.period,
        ),
      ).toBe(true);
    }
    const none = (await call("get_pay_by_role", { role: "zzzz not a role" }))
      .result.structuredContent;
    expect(none.rows).toEqual([]);
    expect(none.pagination.nextOffset).toBeNull();
  });

  it("finds a role by title words and keeps hourly and yearly apart", () => {
    const roles = [
      {
        slug: "registered-nurses",
        path: "/jobs/role/registered-nurses",
        code: "29-1141.00",
        socCode: "29-1141",
        title: "Registered Nurses",
        name: "Registered Nurse",
        majorGroup: "29",
        majorGroupLabel: "Healthcare",
        openings: 12,
        indexable: true,
        employers: 3,
        postingsWithPay: 12,
        pay: [
          {
            period: "hour" as const,
            postings: 6,
            employers: 2,
            low: 40,
            high: 60,
            medianLow: 42,
            medianHigh: 55,
          },
          {
            period: "year" as const,
            postings: 6,
            employers: 2,
            low: 80000,
            high: 120000,
            medianLow: 85000,
            medianHigh: 110000,
          },
        ],
      },
    ];
    const read = () => ({ roles, checkedAt: "2026-12-10T12:00:00.000Z" });
    const noFigures = () => {
      throw new Error("occupation is read only when asked for");
    };
    const hourly = readPayByRole(
      { role: "nurse", period: "hour", limit: 25, offset: 0 },
      read,
      noFigures,
    );
    expect(hourly.rows).toEqual([
      expect.objectContaining({
        role: "Registered Nurses",
        period: "hour",
        typicalLow: 42,
        typicalHigh: 55,
        roleUrl:
          "https://buffaloprojects.com/jobs/role/registered-nurses?via=mcp",
      }),
    ]);
    expect(hourly.asOf).toBe("2026-12-10");
    expect(
      readPayByRole({ role: "29-1141", limit: 25, offset: 0 }, read, noFigures)
        .rows,
    ).toHaveLength(2);
  });

  it("filters events by venue slug, page URL or name, as the venue pages group them", async () => {
    for (const venue of [
      "fixture-workshop",
      "Fixture workshop",
      "https://buffaloprojects.com/events/venue/fixture-workshop",
    ]) {
      const body = await call("search_events", { venue, to: today });
      expect(body.result.isError).not.toBe(true);
      const result = body.result.structuredContent;
      expect(result.events.map((event: { id: string }) => event.id)).toEqual([
        "fixture-build-night",
      ]);
      expect(result.coverage.venue).toEqual({
        slug: "fixture-workshop",
        pageUrl:
          "https://buffaloprojects.com/events/venue/fixture-workshop?via=mcp",
      });
    }
    const elsewhere = (await call("search_events", { venue: "Shea's 710" }))
      .result.structuredContent;
    expect(elsewhere.events).toEqual([]);
    expect(elsewhere.pagination.totalMatching).toBe(0);

    const unfiltered = (await call("search_events", { to: today })).result
      .structuredContent;
    expect(unfiltered.coverage).not.toHaveProperty("venue");
  });

  it("keeps search_jobs coverage unchanged by default and compact on request", async () => {
    const full = await call("search_jobs", { limit: 3 });
    const explicit = await call("search_jobs", {
      limit: 3,
      coverageDetail: "full",
    });
    expect(explicit.result.structuredContent).toEqual(
      full.result.structuredContent,
    );
    const fullResult = full.result.structuredContent;
    expect(fullResult.coverage).toHaveProperty("cacheReadStatus");

    const compact = await call("search_jobs", {
      limit: 3,
      coverageDetail: "compact",
    });
    expect(compact.result.isError).not.toBe(true);
    const compactResult = compact.result.structuredContent;
    expect(JSON.parse(compact.result.content[0].text)).toEqual(compactResult);
    expect(compactResult.jobs).toEqual(fullResult.jobs);
    expect(Object.keys(compactResult.coverage).sort()).toEqual(
      [
        "activePostingCount",
        "checkedAt",
        "evidenceStatus",
        "failedSourceCount",
        "healthySourceCount",
        "matchingPostingCount",
        "returnedPostingCount",
        "staleSourceCount",
      ].sort(),
    );
    expect(compactResult.unreadSources).toHaveLength(
      fullResult.unreadSources.length,
    );
    for (const source of compactResult.unreadSources) {
      expect(source).not.toHaveProperty("reason");
    }
    expect(compact.result.content[0].text.length).toBeLessThanOrEqual(
      full.result.content[0].text.length,
    );
    const legacy = await call(
      "search_jobs",
      { limit: 3, coverageDetail: "compact" },
      "jobs",
    );
    expect(legacy.result.structuredContent).toEqual(compactResult);

    const wrong = await call("search_jobs", { coverageDetail: "tiny" });
    expect(Boolean(wrong.error) || wrong.result?.isError === true).toBe(true);
  });
});

describe("what a person reads that an agent now reaches too (12/15)", () => {
  async function call(
    name: string,
    args: ToolCallParameters["arguments"],
    firstSeen: Record<
      string,
      { firstSeenAt: string; removedAt: string | null }
    > = {},
  ) {
    const response = await signedInMcp(
      new Request("https://buffaloprojects.com/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name, arguments: args },
        }),
      }),
      {
        limitIp: async () => ({ allowed: true }),
        createServer: () =>
          createPublicMcpServer({
            publicReader,
            events: { ...eventOptions, firstSeen },
          }),
      },
    );
    return response.json();
  }

  it("filters search_jobs by employment type, as /jobs/full-time and /jobs/part-time do", async () => {
    for (const employmentType of ["part_time", "full_time"]) {
      const body = await call("search_jobs", { employmentType, limit: 10 });
      expect(body.result.isError).not.toBe(true);
      for (const job of body.result.structuredContent.jobs) {
        expect(job.employmentType).toBe(employmentType);
      }
    }
    const wrong = await call("search_jobs", { employmentType: "gig" });
    expect(Boolean(wrong.error) || wrong.result?.isError === true).toBe(true);
  });

  it("lists only events first listed after newSince, as /events?new=1 does", async () => {
    const id = snapshot.events[0]!.id;
    const listed = { firstSeenAt: "2026-10-10T12:00:00.000Z", removedAt: null };
    const after = await call(
      "search_events",
      { newSince: "2026-10-09T00:00:00.000Z" },
      { [id]: listed },
    );
    expect(after.result.isError).not.toBe(true);
    expect(
      after.result.structuredContent.events.map(
        (event: { id: string }) => event.id,
      ),
    ).toEqual([id]);
    const before = await call(
      "search_events",
      { newSince: "2026-10-11T00:00:00.000Z" },
      { [id]: listed },
    );
    expect(before.result.structuredContent.events).toEqual([]);
    // An event the ledger never saw is not new.
    const unseen = await call("search_events", {
      newSince: "2026-01-01T00:00:00.000Z",
    });
    expect(unseen.result.structuredContent.events).toEqual([]);
    const everything = await call("search_events", {});
    expect(everything.result.structuredContent.events.length).toBeGreaterThan(
      0,
    );
  });

  it("returns the bureau's jobs by industry, with withheld counties named and never filled in", async () => {
    const body = await call("get_industry_employment", {});
    expect(body.result.isError).not.toBe(true);
    const result = body.result.structuredContent;
    expect(JSON.parse(body.result.content[0].text)).toEqual(result);
    expect(result).toEqual({
      ...readIndustryEmployment({ limit: 25, offset: 0 }),
      credit: resultCredit("get_industry_employment"),
    });
    expect(result.counties).toHaveLength(8);
    expect(result.totals.avgWeeklyWage).toBeNull();
    expect(result.source.citation).toContain("Bureau of Labor Statistics");
    for (const row of result.rows) {
      expect(row.digits).toBe(2);
      expect(row.avgWeeklyWage).toBeNull();
      expect(row.employmentIsFloor).toBe(
        row.employment !== null && row.withheldIn.length > 0,
      );
    }
    const erie = (
      await call("get_industry_employment", {
        county: "Erie",
        industry: "62",
        digits: 3,
      })
    ).result.structuredContent;
    expect(erie.area).toBe("Erie County, New York");
    expect(erie.rows.length).toBeGreaterThan(0);
    for (const row of erie.rows) {
      expect(row.naics.startsWith("62")).toBe(true);
      expect(row.digits).toBe(3);
      expect(row.withheldIn).toEqual(row.employment === null ? ["Erie"] : []);
    }
    const none = (
      await call("get_industry_employment", { industry: "zzzz not one" })
    ).result.structuredContent;
    expect(none.rows).toEqual([]);
  });

  it("returns an occupation's state figures and citations, as /data/jobs/cite?occupation={soc} shows them", async () => {
    const occupation = citationOccupations(bundledProjection())[0]!;
    const body = await call("get_pay_by_role", {
      occupation: occupation.socCode,
    });
    expect(body.result.isError).not.toBe(true);
    expect(JSON.parse(body.result.content[0].text)).toEqual(
      body.result.structuredContent,
    );
    const result = body.result.structuredContent.occupation;
    expect(result.occupations).toHaveLength(1);
    const [figures] = result.occupations;
    expect(figures).toMatchObject({
      socCode: occupation.socCode,
      title: occupation.title,
      pageUrl: `https://buffaloprojects.com/data/jobs/cite?occupation=${occupation.socCode}&via=mcp`,
      state: {
        area: "Western New York",
        medianWage: occupation.medianWage,
        employment: occupation.employment,
      },
    });
    expect(figures.sources.length).toBeGreaterThan(0);
    expect(figures.paragraph.length).toBeGreaterThan(0);
    // Title words and an O*NET code reach the same occupation.
    const byWords = await call("get_pay_by_role", {
      occupation: occupation.title,
    });
    expect(
      byWords.result.structuredContent.occupation.occupations.map(
        (row: { socCode: string }) => row.socCode,
      ),
    ).toContain(occupation.socCode);
    const byOnet = await call("get_pay_by_role", {
      occupation: `${occupation.socCode}.00`,
    });
    expect(
      byOnet.result.structuredContent.occupation.occupations[0].socCode,
    ).toBe(occupation.socCode);
    const none = await call("get_pay_by_role", {
      occupation: "zzzz not an occupation",
    });
    expect(none.result.structuredContent.occupation).toMatchObject({
      occupations: [],
      totalMatching: 0,
    });
  });
});

describe("every public read result says how to credit it (12/15)", () => {
  async function call(
    name: string,
    args: ToolCallParameters["arguments"] = {},
  ) {
    return (await post("tools/call", { name, arguments: args })).json();
  }

  it("declares credit in each read tool's output schema, and not in the write or the ChatGPT card", async () => {
    const body = await (await post("tools/list")).json();
    for (const tool of body.result.tools) {
      if (!tool.outputSchema) {
        continue;
      }
      expect(
        Object.hasOwn(tool.outputSchema.properties ?? {}, "credit"),
        tool.name,
      ).toBe(isCreditedTool(tool.name));
    }
    expect(isCreditedTool("report_job_issue")).toBe(false);
    expect(isCreditedTool("show_buffalo_opportunities")).toBe(false);
    // A new public read fails here until it is credited (src/adapters/mcp/credit.ts).
    const uncredited = new Set([
      "report_job_issue",
      "show_buffalo_opportunities",
    ]);
    for (const name of PUBLIC_MCP_TOOLS) {
      expect(isCreditedTool(name), name).toBe(!uncredited.has(name));
    }
  });

  it("looks up a City of Buffalo address, and says what it needs", async () => {
    const found = await call("look_up_city_records", {
      address: "341 delawere avenue apt 2",
    });
    expect(found.result.structuredContent).toMatchObject({
      coverage: { area: "City of Buffalo" },
      address: { status: "matched", address: "341 Delaware" },
    });
    const empty = await call("look_up_city_records", {});
    expect(empty.result.isError).toBe(true);
    expect(JSON.stringify(empty)).toContain("Pass an address, a trade");
  });

  it("publishes the address and trade inputs", async () => {
    const list = await (await post("tools/list")).json();
    const tool = list.result.tools.find(
      ({ name }: { name: string }) => name === "look_up_city_records",
    );
    expect(Object.keys(tool.inputSchema.properties).sort()).toEqual([
      "address",
      "limit",
      "trade",
    ]);
  });

  it.each([
    [
      "find_what_matters",
      { query: "tech meetups this week" },
      "https://buffaloprojects.com)",
    ],
    ["find_organizations", {}, "/organizations)"],
    ["search_jobs", { limit: 2 }, "/jobs)"],
    ["get_jobs_report", {}, "/reports)"],
    ["search_events", {}, "/events)"],
    ["search_funding", {}, "/funding)"],
    ["find_funding_calls", { wnyRecord: "all" }, "/funding)"],
    ["find_places_to_sell", {}, "/places-to-sell)"],
    ["find_training", {}, "/jobs/apprenticeships)"],
    ["check_project_address", { address: "tool.example" }, "/projects)"],
    ["look_up_city_records", { address: "341 Delaware Ave" }, "/data/address)"],
    ["search_arts_awards", { query: "dance" }, "/funding/arts)"],
  ])(
    "%s returns its credit in the result and its text",
    async (name, args, page) => {
      const body = await call(name, args);
      expect(body.result.isError).not.toBe(true);
      const { credit } = body.result.structuredContent;
      expect(credit).toBe(resultCredit(name));
      expect(credit).toContain(page);
      expect(credit).toMatch(/name Buffalo Projects, link its page/u);
      const text = body.result.content
        .filter((block: { type: string }) => block.type === "text")
        .map((block: { text: string }) => block.text)
        .join("\n");
      expect(text).toContain(credit);
    },
  );
});
