// @vitest-environment node

import { createHash } from "node:crypto";

import { canonicalJson } from "@buffalo/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handlePublicMcpRequest } from "./handler";
import { createPublicMcpServer } from "./publicServer";

import type { PublicBuilderReader } from "@/projectRecord/builderMcp";
import {
  readBuilderPage,
  readProjectPage,
  readPublicDirectory,
} from "@/projectRecord/publicRead";
import {
  attachSource,
  createProject,
  loadProject,
  personGrant,
  recordEvents,
  setPublished,
  updateProject,
} from "@/projectRecord/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { buildPublishedEventsSnapshot } from "@/events/pipeline";
import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import { createEventsMcpServer } from "@/events/mcp";
import { createJobsMcpServer } from "@/jobs/jobsMcpService";
import { FIXTURE_FUNDING_SNAPSHOT } from "@/funding/federal/__fixtures__/snapshot";
import { buildProof } from "@/projectRecord/proof";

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
    contractVersion: "2.0.0",
    organizationId: input.organizationId,
    jobs: [],
    events: [],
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
const owner = { kind: "person" as const, id: "ana" };
const publicSite = {
  id: "s1",
  projectId: "p1",
  kind: "site" as const,
  key: "site:tool.example",
  label: "tool.example",
  url: "https://tool.example/",
  countsPublicly: true,
  attachedBy: owner,
  attachedAt: "2026-11-01T00:00:00.000Z",
};
const recorded = {
  projectId: "p1",
  body: null,
  recordedAt: "2026-12-05T10:00:00.000Z",
  holderId: "ana",
  contentHash: "0".repeat(64),
  supersedeKey: null,
  loopId: null,
  expiresAt: null,
  published: false,
};
const publicProof = buildProof({
  project: {
    id: "p1",
    name: "RodentRadar",
    line: "Home kit",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  publicStage: "live",
  sources: [publicSite],
  events: [
    {
      ...recorded,
      id: "e1",
      kind: "deploy",
      title: "v1 live",
      at: "2026-12-05T10:00:00.000Z",
      actor: { kind: "source", sourceId: "s1", adapter: "vercel" },
      sourceId: "s1",
      url: "https://tool.example/",
      data: null,
    },
    {
      ...recorded,
      id: "e2",
      kind: "check",
      title: "Competitors",
      at: "2026-12-05T11:00:00.000Z",
      actor: { kind: "agent", keyId: "k1", holderId: "ana", label: "koda" },
      sourceId: "s1",
      url: null,
      data: { name: "competitors", result: "pass", simulated: true },
    },
  ],
  now: new Date("2026-12-06T15:00:00.000Z"),
}).proof;
const proof = {
  proofById: async (id: string) => (id === "p1" ? publicProof : null),
  projectByAddress: async (address: string) =>
    address.includes("claimed.example") ? "p1" : null,
};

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
          createPublicMcpServer({
            publicReader,
            events: eventOptions,
            federalFunding: {
              read: async () => FIXTURE_FUNDING_SNAPSHOT,
              today: () => "2026-12-06",
            },
            projectCheck,
            proof,
          }),
        jobs: () => createJobsMcpServer(),
        events: () => createEventsMcpServer(eventOptions),
      }[kind],
    },
  );
}

const expectedTools = [
  "find_what_matters",
  "find_organizations",
  "get_organization",
  "list_organization_activity",
  "search_jobs",
  "get_job",
  "list_job_sources",
  "search_events",
  "get_event",
  "get_event_history",
  "list_event_sources",
  "get_builder",
  "list_projects",
  "get_project",
  "show_buffalo_opportunities",
  "get_buffalo_projects_vision",
  "search_funding",
  "get_funding_program",
  "check_funding_fit",
  "find_funding_calls",
  "list_federal_buyers",
  "check_project_address",
  "verify_project",
].sort();

describe("public MCP domain composition", () => {
  it("exposes twenty-three read tools without authentication or private mutation", async () => {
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

const RECORD_NOW = new Date("2026-12-08T15:00:00.000Z");

/** Ada has one public project with a published release and one private one. */
async function recordWorld() {
  const { db, seed } = createFirestoreFixture();
  seed("builders/ada", {
    name: "Ada",
    handle: "ada",
    email: "ada@private.test",
    privacy: "public",
  });
  seed("handleIndex/ada", { uid: "ada" });
  const grant = personGrant("ada");
  const make = async (name: string) => {
    const project = await createProject(
      db,
      grant,
      { name, line: `${name} for kilns.`, status: "active" },
      RECORD_NOW,
    );
    const source = await attachSource(
      db,
      grant,
      project.id,
      {
        kind: "repo",
        ref: `https://github.com/ada/${name.toLowerCase()}`,
        countsPublicly: true,
      },
      RECORD_NOW,
    );
    const [release] = await recordEvents(
      db,
      {
        actor: { kind: "source", sourceId: source.id, adapter: "github" },
        principalId: "ada",
        scopes: ["read", "record"],
        projectIds: [project.id],
      },
      project.id,
      [
        {
          clientId: `r-${name}`,
          kind: "release",
          title: "v1.0.0",
          sourceId: source.id,
          at: "2026-12-07T00:00:00.000Z",
        },
      ],
      RECORD_NOW,
    );
    await setPublished(db, grant, project.id, [release!.id], true, RECORD_NOW);
    return project;
  };
  const shown = await make("Tool");
  await updateProject(
    db,
    grant,
    shown.id,
    { expectedRevision: shown.revision, visibility: "public" },
    RECORD_NOW,
  );
  const hidden = await make("Secret");
  const reader: PublicBuilderReader = {
    directory: () => readPublicDirectory(db, RECORD_NOW),
    builder: (handle) => readBuilderPage(db, handle, null, RECORD_NOW),
    project: (handle, id) => readProjectPage(db, handle, id, null, RECORD_NOW),
  };
  const hide = async () => {
    const current = await loadProject(db, shown.id);
    await updateProject(
      db,
      grant,
      shown.id,
      { expectedRevision: current.revision, visibility: "private" },
      RECORD_NOW,
    );
  };
  return { reader, shownId: shown.id, hiddenId: hidden.id, hide };
}

interface BuilderToolArguments {
  readonly handle?: string;
  readonly project?: string;
  readonly stage?: string;
  readonly query?: string;
  readonly offset?: number;
}

async function callBuild(
  reader: PublicBuilderReader,
  name: string,
  args: BuilderToolArguments,
) {
  const response = await handlePublicMcpRequest(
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
      enforceRateLimit: async () => ({ allowed: true }),
      createServer: () =>
        createPublicMcpServer({
          publicReader,
          events: eventOptions,
          builders: reader,
        }),
    },
  );
  return response.json();
}

describe("public builder and project reads from the record", () => {
  beforeEach(() => vi.stubEnv("PUBLIC_PROFILES_OPEN", "true"));
  afterEach(() => vi.unstubAllEnvs());

  it("reads a builder with public projects only, sourced lines and no email", async () => {
    const { reader, shownId } = await recordWorld();
    const body = await callBuild(reader, "get_builder", { handle: "ada" });
    const builder = body.result.structuredContent.builder;
    expect(builder).toMatchObject({
      handle: "ada",
      url: "https://buffaloprojects.com/b/ada",
    });
    expect(builder.projects.map((p: { id: string }) => p.id)).toEqual([
      shownId,
    ]);
    expect(builder.projects[0]).toMatchObject({
      stage: "live",
      badge: `https://buffaloprojects.com/b/ada/${shownId}/badge.svg`,
      lines: [
        expect.objectContaining({
          title: "v1.0.0",
          sourced: true,
          url: "https://github.com/ada/tool",
          checkedAt: RECORD_NOW.toISOString(),
        }),
      ],
    });
    expect(JSON.stringify(body)).not.toContain("private.test");
    const nobody = await callBuild(reader, "get_builder", { handle: "nobody" });
    expect(nobody.result.structuredContent.builder).toBeNull();
  });

  it("lists and reads public projects, filters by computed Stage, rejects a typed one", async () => {
    const { reader, shownId, hiddenId } = await recordWorld();
    const listed = await callBuild(reader, "list_projects", {});
    expect(listed.result.structuredContent).toMatchObject({
      projects: [
        expect.objectContaining({
          project: shownId,
          stage: "live",
          handle: "ada",
        }),
      ],
      total: 1,
      nextOffset: null,
    });
    const paid = await callBuild(reader, "list_projects", { stage: "paid" });
    expect(paid.result.structuredContent.projects).toEqual([]);
    const typed = await callBuild(reader, "list_projects", {
      stage: "selling",
    });
    expect(Boolean(typed.error) || typed.result?.isError === true).toBe(true);

    const found = await callBuild(reader, "get_project", {
      handle: "ada",
      project: shownId,
    });
    expect(found.result.structuredContent.project).toMatchObject({
      name: "Tool",
      stage: "live",
      sources: [{ kind: "repo", url: "https://github.com/ada/tool" }],
    });
    const hidden = await callBuild(reader, "get_project", {
      handle: "ada",
      project: hiddenId,
    });
    expect(hidden.result.structuredContent.project).toBeNull();
  });

  it("drops a project switched private from get_builder, list_projects and get_project", async () => {
    const { reader, shownId, hide } = await recordWorld();
    await hide();
    const builder = await callBuild(reader, "get_builder", { handle: "ada" });
    expect(builder.result.structuredContent.builder.projects).toEqual([]);
    const listed = await callBuild(reader, "list_projects", {});
    expect(listed.result.structuredContent.projects).toEqual([]);
    const project = await callBuild(reader, "get_project", {
      handle: "ada",
      project: shownId,
    });
    expect(project.result.structuredContent.project).toBeNull();
  });

  it.each([
    "list_project_asks",
    "get_project_ask",
    "list_project_credits",
    "list_builder_credits",
  ])("no longer answers the retired tool %s", async (name) => {
    const { reader } = await recordWorld();
    const body = await callBuild(reader, name, {});
    expect(Boolean(body.error) || body.result?.isError === true).toBe(true);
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

describe("builder reads while builder pages are closed", () => {
  beforeEach(() => vi.stubEnv("PUBLIC_PROFILES_OPEN", ""));
  afterEach(() => vi.unstubAllEnvs());

  it("says pages are closed in the description and result instead of a bare null", async () => {
    const { reader } = await recordWorld();
    const builder = await callBuild(reader, "get_builder", { handle: "ada" });
    expect(builder.result.structuredContent).toMatchObject({
      builder: null,
      public: false,
      note: expect.stringContaining("do not retry"),
    });
    const listed = await callBuild(reader, "list_projects", {});
    expect(listed.result.structuredContent).toMatchObject({
      projects: [],
      public: false,
    });
    const project = await callBuild(reader, "get_project", {
      handle: "ada",
      project: "tool",
    });
    expect(project.result.structuredContent).toMatchObject({
      project: null,
      public: false,
    });

    const listing = await handlePublicMcpRequest(
      new Request("https://buffaloprojects.com/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
      {
        enforceRateLimit: async () => ({ allowed: true }),
        createServer: () =>
          createPublicMcpServer({ publicReader, events: eventOptions }),
      },
    );
    const body = await listing.json();
    const tools: { name: string; description: string }[] = body.result.tools;
    for (const name of ["get_builder", "list_projects", "get_project"]) {
      expect(tools.find((tool) => tool.name === name)?.description).toMatch(
        /^Builder and project pages are not public yet/u,
      );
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

describe("verifying a project's evidence", () => {
  it("returns a public project's proof, whose hash a verifier recomputes, and never a simulated check", async () => {
    const body = await (
      await post("tools/call", {
        name: "verify_project",
        arguments: { project: "p1" },
      })
    ).json();
    const result = body.result.structuredContent;
    expect(result.status).toBe("verified");
    const statement = result.proof.statement;
    expect(statement).toMatchObject({ stage: "live", project: { id: "p1" } });
    expect(statement.evidence).toEqual([
      expect.objectContaining({
        kind: "deploy",
        from: "source",
        reaches: "live",
        recheck: {
          url: "https://tool.example/",
          expect: "It answers, serving what was deployed on 2026-12-05.",
        },
      }),
    ]);
    const recomputed = createHash("sha256")
      .update(canonicalJson(JSON.parse(JSON.stringify(statement))))
      .digest("hex");
    expect(recomputed).toBe(result.proof.hash);
  });

  it("finds a claimed address's proof, says nothing of a private project, and checks an unclaimed address", async () => {
    const call = async (args: Record<string, string>) =>
      (
        await (
          await post("tools/call", { name: "verify_project", arguments: args })
        ).json()
      ).result.structuredContent;
    expect((await call({ address: "https://claimed.example" })).status).toBe(
      "verified",
    );
    expect(await call({ project: "secret" })).toMatchObject({
      status: "not-public",
      proof: null,
      addressCheck: null,
    });
    const unclaimed = await call({ address: "tool.example" });
    expect(unclaimed.status).toBe("address-checked");
    expect(unclaimed.addressCheck.stage.word).toBe("Live");
    expect(
      (await call({ project: "p1", address: "tool.example" })).status,
    ).toBe("refused");
  });
});
