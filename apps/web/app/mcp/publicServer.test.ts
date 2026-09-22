// @vitest-environment node

import { describe, expect, it } from "vitest";

import { handlePublicMcpRequest } from "./handler";
import { createPublicMcpServer } from "./publicServer";

import type { EventSearchCatalog } from "@/events/search";
import type { PublicNetworkMcpReader } from "@/networkMcp";
import { createJobsMcpServer } from "@/services/jobsMcpService";

const now = new Date("2026-10-13T16:00:00.000Z");
const reviewedAt = "2026-09-21T12:00:00.000Z";
const catalog: EventSearchCatalog = {
  generatedAt: reviewedAt,
  events: [{
    id: "fixture-build-night",
    name: "Build night",
    eventFamily: "Making",
    status: "scheduled",
    dateOrCadence: "2026-10-13",
    host: "Fixture organizer",
    venue: "Fixture workshop",
    audience: "Builders",
    sourceUrl: "https://example.org/build-night",
    checkedAt: reviewedAt,
    occurrenceDates: ["2026-10-13"],
    isRecurring: false,
  }],
  sourceRuns: [],
};

const publicReader: PublicNetworkMcpReader = {
  findOrganizations: async () => [],
  getOrganization: async () => null,
  listOrganizationActivity: async (input) => ({
    contractVersion: "1.0.0",
    organizationId: input.organizationId,
    jobs: [], events: [], spaces: [], cohorts: [],
  }),
  getSpace: async () => null,
  listPublicCohorts: async () => [],
  getPublicCohort: async () => null,
  resolveCanonicalIdentity: async () => ({
    canonical: null, detailsUrl: null, correctionUrl: null,
  }),
};

interface ToolCallParameters {
  readonly name: string;
  readonly arguments?: {
    readonly id?: string;
    readonly query?: string;
    readonly from?: string;
    readonly through?: string;
    readonly limit?: number;
    // Deliberately invalid input used to prove the public schema rejects it.
    readonly resume?: string;
  };
}

async function post(method: string, params?: ToolCallParameters, jobsOnly = false) {
  return handlePublicMcpRequest(new Request("https://buffaloprojects.com/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }), {
    enforceRateLimit: async () => ({ allowed: true }),
    createServer: jobsOnly ? createJobsMcpServer : () => createPublicMcpServer({
      publicReader,
      events: { catalog, now: () => now },
    }),
  });
}

const expectedTools = [
  "find_what_matters", "network_find_organization", "network_get_organization",
  "network_list_organization_activity", "network_get_space",
  "network_list_public_cohorts", "network_get_public_cohort",
  "network_resolve_canonical_identity", "search_jobs", "get_job",
  "list_job_sources", "search_events", "get_event", "list_event_sources",
  "list_project_asks", "get_project_ask", "list_weekly_outputs", "get_weekly_output",
  "list_project_exhibits", "get_project_exhibit",
].sort();

describe("public MCP domain composition", () => {
  it("exposes twenty read tools without authentication or private mutation", async () => {
    const response = await post("tools/list");
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(body.result.tools.map((tool: { name: string }) => tool.name).sort()).toEqual(expectedTools);
    expect(body.result.tools.every((tool: {
      annotations: { readOnlyHint: boolean; destructiveHint: boolean };
    }) => tool.annotations.readOnlyHint && !tool.annotations.destructiveHint)).toBe(true);
  });
  it("preserves Jobs-only schemas and descriptions exactly", async () => {
    const combined = await (await post("tools/list")).json();
    const legacy = await (await post("tools/list", undefined, true)).json();
    for (const tool of legacy.result.tools as Array<{ name: string }>) {
      expect(combined.result.tools.find((item: { name: string }) => item.name === tool.name)).toEqual(tool);
    }
  });
  it("returns the existing Jobs search result on either server", async () => {
    const params = { name: "search_jobs", arguments: { limit: 1 } };
    const combined = await (await post("tools/call", params)).json();
    const legacy = await (await post("tools/call", params, true)).json();
    expect(combined.result.isError).not.toBe(true);
    expect(combined.result.structuredContent).toEqual(legacy.result.structuredContent);
  });
  it("returns a null missing Job rather than fabricating an opening", async () => {
    const body = await (await post("tools/call", {
      name: "get_job", arguments: { id: "fixture-job-that-does-not-exist" },
    })).json();
    expect(body.result.structuredContent.job).toBeNull();
  });
  it("preserves the Jobs source-list result", async () => {
    const params = { name: "list_job_sources", arguments: {} };
    const combined = await (await post("tools/call", params)).json();
    const legacy = await (await post("tools/call", params, true)).json();
    expect(combined.result.structuredContent).toEqual(legacy.result.structuredContent);
  });
  it("searches Events with original source-review evidence", async () => {
    const body = await (await post("tools/call", {
      name: "search_events", arguments: { query: "build", through: "2026-10-13" },
    })).json();
    expect(body.result.isError).not.toBe(true);
    expect(body.result.structuredContent.events[0]).toMatchObject({
      id: "fixture-build-night", dates: ["2026-10-13"],
      source: { reviewedAt, url: "https://example.org/build-night" },
    });
    expect(body.result.structuredContent.coverage.liveRevalidated).toBe(false);
  });
  it("reads the same Event and returns null for a missing ID", async () => {
    for (const id of ["fixture-build-night", "missing"]) {
      const body = await (await post("tools/call", {
        name: "get_event", arguments: { id },
      })).json();
      if (id === "missing") {
        expect(body.result.structuredContent.event).toBeNull();
      } else {
        expect(body.result.structuredContent.event.id).toBe(id);
      }
    }
  });
  it("exposes Event source processing without claiming a live check", async () => {
    const body = await (await post("tools/call", {
      name: "list_event_sources", arguments: {},
    })).json();
    expect(body.result.structuredContent.sources).toEqual([]);
    expect(body.result.structuredContent.coverage.snapshotReviewedAt).toBe(reviewedAt);
    expect(body.result.structuredContent.coverage.liveRevalidated).toBe(false);
  });
  it.each([
    { from: "2026-02-30" }, { limit: 51 }, { from: "2026-10-20", through: "2026-10-13" },
    { resume: "private material" },
  ])("rejects invalid or unsupported Event inputs: %j", async (args) => {
    const body = await (await post("tools/call", { name: "search_events", arguments: args })).json();
    expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
  });
  it("does not add protected commands to the public server", async () => {
    const body = await (await post("tools/call", { name: "network_commit_change", arguments: {} })).json();
    expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
  });
  it("does not require private storage to list public Cohorts", async () => {
    const body = await (await post("tools/call", { name: "network_list_public_cohorts", arguments: {} })).json();
    expect(body.result.structuredContent.results).toEqual([]);
  });
});
