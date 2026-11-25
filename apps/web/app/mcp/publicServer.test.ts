// @vitest-environment node

import { describe, expect, it } from "vitest";

import { handlePublicMcpRequest } from "./handler";
import { createPublicMcpServer } from "./publicServer";

import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import { createEventsMcpServer } from "@/events/mcp";
import { createJobsMcpServer } from "@/jobs/jobsMcpService";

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

interface ToolCallParameters {
  readonly name: string;
  readonly arguments?: {
    readonly id?: string;
    readonly query?: string;
    readonly from?: string;
    readonly to?: string;
    readonly limit?: number;
    // Deliberately invalid input used to prove the public schema rejects it.
    readonly resume?: string;
  };
}

type ServerKind = "public" | "jobs" | "events";

async function post(
  method: string,
  params?: ToolCallParameters,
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
          createPublicMcpServer({ publicReader, events: eventOptions }),
        jobs: () => createJobsMcpServer(),
        events: () => createEventsMcpServer(eventOptions),
      }[kind],
    },
  );
}

const expectedTools = [
  "find_what_matters",
  "network_find_organization",
  "network_get_organization",
  "network_list_organization_activity",
  "network_get_space",
  "network_list_public_cohorts",
  "network_get_public_cohort",
  "network_resolve_canonical_identity",
  "search_jobs",
  "get_job",
  "list_job_sources",
  "search_events",
  "get_event",
  "get_event_history",
  "list_event_sources",
  "list_project_asks",
  "get_project_ask",
  "list_project_credits",
  "list_builder_credits",
  "list_weekly_outputs",
  "get_weekly_output",
  "list_project_exhibits",
  "get_project_exhibit",
  "show_buffalo_opportunities",
  "get_buffalo_projects_vision",
].sort();

describe("public MCP domain composition", () => {
  it("exposes twenty-five read tools without authentication or private mutation", async () => {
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
    { limit: 51 },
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
  it("does not require private storage to list public Cohorts", async () => {
    const body = await (
      await post("tools/call", {
        name: "network_list_public_cohorts",
        arguments: {},
      })
    ).json();
    expect(body.result.structuredContent.results).toEqual([]);
  });
});
