import { createServer, type Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import {
  fixtureGrid,
  gridDataJson,
  gridFindingsHtml,
  type FixtureGrid,
} from "./gridFixture";

/**
 * The Automation Grid connector end to end: a synthetic Grid over real HTTP,
 * the record's own route handlers over the isolated emulator, and an agent
 * key minted the way a person mints one. The sync is a client like any other.
 */

const HOLDER = "grid-founder";
let grid: FixtureGrid = fixtureGrid();
let server: Server;
let gridUrl = "";
let token = "";
/** One route: its path, and its methods given the path's captured segments. */
type Handler = (request: Request, segments: string[]) => Promise<Response>;
let routes: {
  pattern: RegExp;
  methods: Partial<Record<"GET" | "POST" | "PATCH", Handler>>;
}[];
let runGridSync: typeof import("@/projectRecord/gridSyncClient").runGridSync;
let gridPlanWrites: typeof import("@/projectRecord/gridSync").gridPlanWrites;
let store: typeof import("@/projectRecord/store");
let adminDb: typeof import("@/services/firebaseAdmin").adminDb;

/** Dispatches to the real route handlers, exactly as Next would. */
async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const url = new URL(input);
  const method =
    init?.method === "POST" || init?.method === "PATCH" ? init.method : "GET";
  for (const route of routes) {
    const match = route.pattern.exec(url.pathname);
    const handler = match ? route.methods[method] : undefined;
    if (match && handler) {
      return handler(new Request(url, init), match.slice(1));
    }
  }
  return new Response(JSON.stringify({ error: "no route" }), { status: 404 });
}

const params = <T>(value: T) => ({ params: Promise.resolve(value) });

const sync = (apply: boolean) =>
  runGridSync({
    gridUrl,
    apiUrl: "http://record.test",
    token,
    apply,
    fetch: apiFetch,
    sleep: async () => undefined,
  });

beforeAll(async () => {
  process.env["PROJECT_RECORD_BUILDER_IDS"] = HOLDER;
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "1";
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] = "demo-buffalo-record";
  // Every request comes from one address; the limiter is not what this tests.
  process.env["RATE_LIMIT_MAX_REQUESTS"] = "100000";
  ({ runGridSync } = await import("@/projectRecord/gridSyncClient"));
  ({ gridPlanWrites } = await import("@/projectRecord/gridSync"));
  store = await import("@/projectRecord/store");
  ({ adminDb } = await import("@/services/firebaseAdmin"));
  const projects = await import("../../app/api/projects/route");
  const project = await import("../../app/api/projects/[projectId]/route");
  const events =
    await import("../../app/api/projects/[projectId]/events/route");
  const sources =
    await import("../../app/api/projects/[projectId]/sources/route");
  const loops =
    await import("../../app/api/projects/[projectId]/loops/[loopId]/route");
  const lookup = await import("../../app/api/projects/lookup/route");
  const self = await import("../../app/api/agent-keys/self/route");
  routes = [
    {
      pattern: /^\/api\/agent-keys\/self$/u,
      methods: { GET: (r) => self.GET(r) },
    },
    {
      pattern: /^\/api\/projects$/u,
      methods: { GET: (r) => projects.GET(r), POST: (r) => projects.POST(r) },
    },
    {
      pattern: /^\/api\/projects\/lookup$/u,
      methods: { GET: (r) => lookup.GET(r) },
    },
    {
      pattern: /^\/api\/projects\/([^/]+)\/events$/u,
      methods: {
        GET: (r, [projectId = ""]) => events.GET(r, params({ projectId })),
        POST: (r, [projectId = ""]) => events.POST(r, params({ projectId })),
      },
    },
    {
      pattern: /^\/api\/projects\/([^/]+)\/sources$/u,
      methods: {
        POST: (r, [projectId = ""]) => sources.POST(r, params({ projectId })),
      },
    },
    {
      pattern: /^\/api\/projects\/([^/]+)\/loops\/([^/]+)$/u,
      methods: {
        POST: (r, [projectId = "", loopId = ""]) =>
          loops.POST(r, params({ projectId, loopId })),
      },
    },
    {
      pattern: /^\/api\/projects\/([^/]+)$/u,
      methods: {
        GET: (r, [projectId = ""]) => project.GET(r, params({ projectId })),
        PATCH: (r, [projectId = ""]) => project.PATCH(r, params({ projectId })),
      },
    },
  ];

  server = createServer((request, response) => {
    if (request.url === "/data") {
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(gridDataJson(grid)));
    } else if (request.url === "/findings") {
      response.setHeader("Content-Type", "text/html");
      response.end(gridFindingsHtml(grid));
    } else {
      response.statusCode = 404;
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = z.object({ port: z.number() }).parse(server.address());
  gridUrl = `http://127.0.0.1:${port}`;

  ({ token } = await store.mintAgentKey(
    adminDb,
    HOLDER,
    {
      label: "Automation Grid",
      scopes: ["read", "record", "loops", "sources", "manage"],
      projectIds: null,
    },
    new Date(),
  ));
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await adminDb.terminate();
});

async function gridProjects() {
  const grant = store.personGrant(HOLDER);
  const rows = await store.readPortfolio(adminDb, grant, new Date());
  return Promise.all(
    rows.map((row) =>
      store.readBrief(adminDb, grant, row.project.id, new Date()),
    ),
  );
}

describe("Automation Grid sync", () => {
  it("dry run plans everything and writes nothing", async () => {
    const run = await sync(false);
    expect(run.applied).toBeNull();
    expect(run.counts).toMatchObject({ creates: 18, findings: 25, checks: 9 });
    expect(await gridProjects()).toHaveLength(0);
  });

  it("applies once, then a second run writes nothing new", async () => {
    const first = await sync(true);
    // Agents only report by default: archiving waits on a person's answer.
    expect(first.applied).toMatchObject({
      created: 18,
      sources: 30,
      statusChanges: 0,
      recorded: 25 + 9 + 17 + 18 + 1,
      duplicates: 0,
      loopsClosed: 0,
      taken: [],
      remaining: [],
    });

    const briefs = await gridProjects();
    expect(briefs).toHaveLength(18);
    const loops = briefs.flatMap((b) => b.openLoops);
    expect(loops.filter((l) => l.kind === "finding")).toHaveLength(25);
    expect(loops.filter((l) => l.kind === "task")).toHaveLength(17);
    expect(loops.every((l) => l.openedBy.kind === "agent")).toBe(true);
    expect(briefs.filter((b) => b.project.status === "archived")).toEqual([]);
    const seventeen = briefs.find(
      (b) => b.project.name === "Sample Venture 17",
    );
    expect(
      seventeen?.openLoops
        .filter((l) => l.needs === "person")
        .map((l) => l.title),
    ).toEqual([expect.stringMatching(/^Mark Sample Venture 17 archived\?/u)]);
    expect(
      briefs.find((b) => b.project.name === "Sample Venture 16")?.project
        .status,
    ).toBe("paused");
    expect(
      briefs.find((b) => b.project.name === "Sample Venture 02")?.state,
    ).toBeDefined();

    const second = await sync(true);
    expect(gridPlanWrites(second.counts)).toBe(0);
    expect(second.applied).toMatchObject({
      created: 0,
      sources: 0,
      recorded: 0,
      duplicates: 0,
      loopsClosed: 0,
      remaining: [],
    });
    // The question is asked once per stage change, so a rerun is quiet.
    expect(second.counts.notices).toEqual({
      "finding-unknown-slug": 1,
      "site-taken": 1,
      "site-invalid": 1,
    });
  });

  it("follows the Grid as it changes, and settles again", async () => {
    // An owner lets the Grid act on 03; 04 stays at Report.
    const three = (await gridProjects()).find(
      (b) => b.project.name === "Sample Venture 03",
    )!;
    await store.updateProject(
      adminDb,
      store.personGrant(HOLDER),
      three.project.id,
      {
        expectedRevision: three.project.revision,
        agents: { level: "act", people: {} },
      },
      new Date(),
    );
    grid = fixtureGrid();
    grid.findings.find((f) => f.fid === 101)!.status = "done";
    grid.findings.find((f) => f.fid === 102)!.status = "wontfix";
    grid.projects[1]!.next_step = "A new synthetic next step";
    grid.projects[2]!.stage = "paused";
    grid.projects[3]!.stage = "paused";
    const changed = await sync(true);
    expect(changed.applied).toMatchObject({
      created: 0,
      statusChanges: 1,
      // 01's two findings and 02's old step close; 03 and 04 each get a
      // stage note, 02 a new step, and 04 a question instead of a pause.
      loopsClosed: 2 + 1,
      recorded: 1 + 1 + 1 + 1,
      remaining: [],
    });
    const briefs = await gridProjects();
    const four = briefs.find((b) => b.project.name === "Sample Venture 04")!;
    expect(four.project.status).toBe("active");
    expect(
      four.openLoops.filter((l) => l.needs === "person").map((l) => l.title),
    ).toEqual([expect.stringMatching(/^Mark Sample Venture 04 paused\?/u)]);
    const two = briefs.find((b) => b.project.name === "Sample Venture 02")!;
    expect(
      two.openLoops.filter((l) => l.kind === "task").map((l) => l.title),
    ).toEqual(["A new synthetic next step"]);
    expect(
      briefs.find((b) => b.project.name === "Sample Venture 03")?.project
        .status,
    ).toBe("paused");
    expect(
      briefs
        .find((b) => b.project.name === "Sample Venture 01")
        ?.openLoops.filter((l) => l.kind === "finding"),
    ).toHaveLength(0);

    const settled = await sync(true);
    expect(gridPlanWrites(settled.counts)).toBe(0);
    expect(settled.applied?.remaining).toEqual([]);
  });

  it("reports what it could not write and exits non-zero through `remaining`", async () => {
    grid.projects[0]!.next_step = "One more synthetic step";
    const original = apiFetch;
    const failing = (input: string, init?: RequestInit) =>
      init?.method === "POST" && input.endsWith("/events")
        ? Promise.resolve(
            new Response(JSON.stringify({ error: "down" }), { status: 503 }),
          )
        : original(input, init);
    const partial = await runGridSync({
      gridUrl,
      apiUrl: "http://record.test",
      token,
      apply: true,
      fetch: failing,
      sleep: async () => undefined,
    });
    expect(partial.applied?.remaining).toEqual([
      expect.stringMatching(/^sample-01: 1 events \(grid-next-sample-01-/u),
    ]);
    // The retry later reuses the same clientIds and lands exactly once.
    const retried = await sync(true);
    expect(retried.applied).toMatchObject({ recorded: 1, remaining: [] });
    expect(gridPlanWrites((await sync(false)).counts)).toBe(0);
  });
});
