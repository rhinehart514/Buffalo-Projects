// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { RecordRuleBroken } from "@/projectRecord/core";
import * as joins from "@/projectRecord/joins";
import * as people from "@/projectRecord/people";
import * as store from "@/projectRecord/store";
import * as today from "@/projectRecord/today";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * Every project-record route, through its real handler: the gate, the
 * person-only rule, body and query parsing, and which store call it makes.
 * The store itself is covered against a real emulator in tests/projectRecord.
 */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");

const project = {
  id: "p1",
  name: "RodentRadar",
  line: "",
  status: "active" as const,
  visibility: "private" as const,
  members: { "builder-1": "owner" as const },
  memberIds: ["builder-1"],
  createdAt: "2026-12-01T00:00:00.000Z",
  createdBy: { kind: "person" as const, id: "builder-1" },
  updatedAt: "2026-12-01T00:00:00.000Z",
  revision: 1,
};
const state = {
  stage: "idea" as const,
  publicStage: "idea" as const,
  lastMovementAt: null,
  quiet: false,
  measures: [],
  failingChecks: [],
  open: { any: 0, person: 0, claimed: 0 },
  attention: [],
  activeAgents: [],
};
const loop = {
  id: "l1",
  projectId: "p1",
  kind: "finding" as const,
  needs: "any" as const,
  title: "Checkout returns 500",
  state: "open" as const,
  openedBy: {
    kind: "agent" as const,
    keyId: "k1",
    holderId: "builder-1",
    label: "koda",
  },
  openedAt: "2026-12-01T00:00:00.000Z",
  openEventId: "l1",
  claim: null,
  outcome: null,
  closedBy: null,
  closedAt: null,
  evidence: [],
  revision: 1,
};
const person = { kind: "person", id: "builder-1" };

const spies = {
  portfolio: vi
    .spyOn(store, "readPortfolio")
    .mockResolvedValue([{ project, state }]),
  create: vi.spyOn(store, "createProject").mockResolvedValue(project),
  brief: vi.spyOn(store, "readBrief").mockResolvedValue({
    project,
    sources: [],
    state,
    openLoops: [loop],
    recent: [],
    seen: { at: null, newByOthers: 0 },
  }),
  update: vi.spyOn(store, "updateProject").mockResolvedValue(project),
  list: vi
    .spyOn(store, "listEvents")
    .mockResolvedValue({ events: [], next: null }),
  record: vi
    .spyOn(store, "recordEvents")
    .mockResolvedValue([
      { id: "e1", clientId: "c1", outcome: "recorded", loopId: null },
    ]),
  attach: vi.spyOn(store, "attachSource").mockResolvedValue({
    id: "s1",
    projectId: "p1",
    kind: "repo",
    key: "repo:github.com/a/b",
    label: "a/b",
    url: null,
    countsPublicly: false,
    attachedBy: { kind: "person", id: "builder-1" },
    attachedAt: "2026-12-01T00:00:00.000Z",
  }),
  detach: vi.spyOn(store, "detachSource").mockResolvedValue(undefined),
  loop: vi.spyOn(store, "actOnLoop").mockResolvedValue(loop),
  members: vi.spyOn(store, "changeProjectMembers").mockResolvedValue(project),
  seen: vi.spyOn(store, "markSeen").mockResolvedValue(undefined),
  publish: vi.spyOn(store, "setPublished").mockResolvedValue(1),
  feed: vi.spyOn(store, "readFeed").mockResolvedValue([]),
  lookup: vi.spyOn(store, "findProjectBySource").mockResolvedValue(null),
  keys: vi.spyOn(store, "listAgentKeys").mockResolvedValue([]),
  mint: vi.spyOn(store, "mintAgentKey").mockResolvedValue({
    key: {
      id: "k1",
      holderId: "builder-1",
      label: "koda",
      scopes: ["read"],
      projectIds: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      lastUsedAt: null,
      revokedAt: null,
    },
    token: "bpk_k1.secret",
  }),
  revoke: vi.spyOn(store, "revokeAgentKey").mockResolvedValue(undefined),
  people: vi.spyOn(people, "readPeople").mockResolvedValue({}),
  joinAsks: vi
    .spyOn(joins, "readJoinAsks")
    .mockResolvedValue({ people: [], asks: [] }),
  inbox: vi.spyOn(store, "readInbox").mockResolvedValue([]),
  crew: vi
    .spyOn(store, "readCrew")
    .mockResolvedValue({ people: ["builder-1"], agents: [], groups: [] }),
  runs: vi.spyOn(store, "listRuns").mockResolvedValue([]),
  startRun: vi.spyOn(store, "createRun").mockResolvedValue({
    id: "r1",
    skill: "seo",
    runner: { holderId: "builder-1", label: "koda" },
    target: { all: true },
    requestedBy: { kind: "person", id: "builder-1" },
    memberIds: ["builder-1"],
    items: {},
    createdAt: "2026-12-01T00:00:00.000Z",
    every: null,
    nextAt: null,
    scheduleId: null,
  }),
  stop: vi.spyOn(store, "stopSchedule").mockResolvedValue(undefined),
  skills: vi.spyOn(store, "setAgentSkills").mockResolvedValue(1),
  today: vi.spyOn(today, "readToday").mockResolvedValue({
    you: "builder-1",
    portfolio: [],
    lately: [],
    people: {},
  }),
};

const base = "https://buffaloprojects.com/api";
const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});

const projects = await import("./route");
const one = await import("./[projectId]/route");
const events = await import("./[projectId]/events/route");
const sources = await import("./[projectId]/sources/route");
const loops = await import("./[projectId]/loops/[loopId]/route");
const members = await import("./[projectId]/members/route");
const seen = await import("./[projectId]/seen/route");
const publish = await import("./[projectId]/publish/route");
const feed = await import("./feed/route");
const lookup = await import("./lookup/route");
const todayRoute = await import("./today/route");
const keys = await import("../agent-keys/route");
const self = await import("../agent-keys/self/route");
const selfSkills = await import("../agent-keys/self/skills/route");
const inbox = await import("./inbox/route");
const crew = await import("./crew/route");
const runs = await import("./runs/route");
const run = await import("./runs/[runId]/route");
const briefRoute = await import("./[projectId]/brief/route");

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("project record routes", () => {
  it("are closed to anyone not signed in or not named in the gate", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await projects.GET(new Request(`${base}/projects`))).status).toBe(
      401,
    );
    vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "someone-else");
    expect((await projects.GET(new Request(`${base}/projects`))).status).toBe(
      403,
    );
    vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");
    expect(spies.portfolio).not.toHaveBeenCalled();
  });

  it("reads the portfolio with names, and creates a project", async () => {
    expect((await projects.GET(new Request(`${base}/projects`))).status).toBe(
      200,
    );
    expect(spies.portfolio).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ actor: person }),
      expect.any(Date),
    );
    const created = await projects.POST(
      jsonRequest(
        `${base}/projects`,
        JSON.stringify({ name: "BitHustle", clientId: "grid-bithustle" }),
      ),
    );
    expect(created.status).toBe(201);
    expect(spies.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        name: "BitHustle",
        clientId: "grid-bithustle",
        status: "active",
      }),
      expect.any(Date),
    );
    expect(
      (
        await projects.POST(
          jsonRequest(`${base}/projects`, JSON.stringify({ nope: 1 })),
        )
      ).status,
    ).toBe(400);
  });

  it("reads a brief with the people it names, and updates a project by revision", async () => {
    const read = await one.GET(
      new Request(`${base}/projects/p1`),
      params({ projectId: "p1" }),
    );
    expect(read.status).toBe(200);
    expect(spies.people).toHaveBeenCalledWith(["builder-1", "builder-1"]);
    expect(await read.json()).toMatchObject({ joinAsks: [] });
    expect(
      (
        await one.GET(
          new Request(`${base}/projects/bad%2Fid`),
          params({ projectId: "bad/id" }),
        )
      ).status,
    ).toBe(400);
    const patched = await one.PATCH(
      jsonRequest(
        `${base}/projects/p1`,
        JSON.stringify({ expectedRevision: 1, status: "paused" }),
        "PATCH",
      ),
      params({ projectId: "p1" }),
    );
    expect(patched.status).toBe(200);
    expect(spies.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { expectedRevision: 1, status: "paused" },
      expect.any(Date),
    );
  });

  it("reads the brief as data or as the Markdown an agent's context file holds, and changes it one op at a time", async () => {
    const brief = {
      version: 3,
      lines: [
        {
          id: "b1",
          section: "problem" as const,
          text: "Pills get missed",
          by: { kind: "person" as const, id: "builder-1" },
          at: "2026-12-01T00:00:00.000Z",
          state: "kept" as const,
        },
      ],
      boundaries: { money: "never" as const },
    };
    spies.brief.mockResolvedValueOnce({
      project: { ...project, brief },
      sources: [],
      state: {
        ...state,
        boundaries: {
          repo: "free",
          site: "free",
          users: "never",
          money: "never",
          outreach: "ask",
          public: "ask",
        },
        nextStage: {
          to: "building",
          items: [
            { label: "Who it's for", done: false, who: "you", loopId: null },
          ],
        },
      },
      openLoops: [],
      recent: [],
      seen: null,
      trend: [],
      briefReads: [],
    });
    const md = await briefRoute.GET(
      new Request(`${base}/projects/p1/brief?format=md`),
      params({ projectId: "p1" }),
    );
    expect(md.status).toBe(200);
    expect(md.headers.get("x-buffalo-brief")).toBe("3");
    const text = await md.text();
    expect(text).toContain("Brief v3 · Idea");
    expect(text).toContain("- Pills get missed");
    expect(text).toContain("- Money: Never. do not touch it.");
    expect(text).toContain("- Who it's for (a person writes this)");

    const change = vi
      .spyOn(store, "changeBrief")
      .mockResolvedValue({ ...project, groups: [], brief });
    const posted = await briefRoute.POST(
      jsonRequest(
        `${base}/projects/p1/brief`,
        JSON.stringify({ op: "boundary", surface: "repo", setting: "ask" }),
      ),
      params({ projectId: "p1" }),
    );
    expect(posted.status).toBe(200);
    expect(change).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { op: "boundary", surface: "repo", setting: "ask" },
      expect.any(Date),
    );
    const bad = await briefRoute.POST(
      jsonRequest(
        `${base}/projects/p1/brief`,
        JSON.stringify({ op: "boundary", surface: "moon", setting: "ask" }),
      ),
      params({ projectId: "p1" }),
    );
    expect(bad.status).toBe(400);
  });

  it("maps a broken rule to its status", async () => {
    spies.update.mockRejectedValueOnce(
      new RecordRuleBroken("conflict", "The project changed; read it again"),
    );
    const response = await one.PATCH(
      jsonRequest(
        `${base}/projects/p1`,
        JSON.stringify({ expectedRevision: 1 }),
        "PATCH",
      ),
      params({ projectId: "p1" }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "conflict" });
  });

  it("pages the timeline and records events", async () => {
    expect(
      (
        await events.GET(
          new Request(`${base}/projects/p1/events?limit=10&before=x~y`),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
    expect(spies.list).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { before: "x~y", limit: 10 },
    );
    const body = JSON.stringify({
      events: [{ clientId: "c1", kind: "note", title: "Shipped" }],
    });
    expect(
      (
        await events.POST(
          jsonRequest(`${base}/projects/p1/events`, body),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await events.POST(
          jsonRequest(
            `${base}/projects/p1/events`,
            JSON.stringify({ events: [] }),
          ),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(400);
  });

  it("attaches and detaches sources, and moves loops", async () => {
    expect(
      (
        await sources.POST(
          jsonRequest(
            `${base}/projects/p1/sources`,
            JSON.stringify({ kind: "repo", ref: "a/b" }),
          ),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(201);
    expect(
      (
        await sources.DELETE(
          new Request(`${base}/projects/p1/sources?sourceId=s1`, {
            method: "DELETE",
          }),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
    expect(spies.detach).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      "s1",
      expect.any(Date),
    );
    const claim = await loops.POST(
      jsonRequest(
        `${base}/projects/p1/loops/l1`,
        JSON.stringify({ action: "claim" }),
      ),
      params({ projectId: "p1", loopId: "l1" }),
    );
    expect(claim.status).toBe(200);
    expect(spies.loop).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      "l1",
      { action: "claim", minutes: 30 },
      expect.any(Date),
    );
  });

  it("keeps membership, publishing and keys to a signed-in person", async () => {
    expect(
      (
        await members.POST(
          jsonRequest(
            `${base}/projects/p1/members`,
            JSON.stringify({ add: { "builder-2": "owner" } }),
          ),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await seen.POST(
          new Request(`${base}/projects/p1/seen`, { method: "POST" }),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await publish.POST(
          jsonRequest(
            `${base}/projects/p1/publish`,
            JSON.stringify({ eventIds: ["e1"], published: true }),
          ),
          params({ projectId: "p1" }),
        )
      ).status,
    ).toBe(200);
    expect((await keys.GET(new Request(`${base}/agent-keys`))).status).toBe(
      200,
    );
    expect(
      (
        await keys.POST(
          jsonRequest(`${base}/agent-keys`, JSON.stringify({ label: "koda" })),
        )
      ).status,
    ).toBe(201);
    expect(spies.mint).toHaveBeenCalledWith(
      expect.anything(),
      "builder-1",
      { label: "koda", scopes: ["read", "record", "loops"], projectIds: null },
      expect.any(Date),
    );
    expect(
      (
        await keys.DELETE(
          new Request(`${base}/agent-keys?id=k1`, { method: "DELETE" }),
        )
      ).status,
    ).toBe(200);
    const agent = new Request(`${base}/agent-keys`, {
      headers: { Authorization: "Bearer bpk_k1abcd.secretsecretsecretsecret" },
    });
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce({
      actor: {
        kind: "agent",
        keyId: "k1abcd",
        holderId: "builder-1",
        label: "koda",
      },
      principalId: "builder-1",
      scopes: ["read", "record"],
      projectIds: null,
    });
    expect((await keys.GET(agent)).status).toBe(403);
  });

  it("answers today, the feed, a lookup and who a credential is", async () => {
    expect(
      (await todayRoute.GET(new Request(`${base}/projects/today`))).status,
    ).toBe(200);
    expect(
      (
        await feed.GET(
          new Request(
            `${base}/projects/feed?kinds=decision,note&q=stripe&limit=5`,
          ),
        )
      ).status,
    ).toBe(200);
    expect(spies.feed).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { kinds: ["decision", "note"], query: "stripe", limit: 5 },
    );
    expect(
      (await feed.GET(new Request(`${base}/projects/feed?kinds=nonsense`)))
        .status,
    ).toBe(400);
    expect(
      (
        await lookup.GET(
          new Request(`${base}/projects/lookup?kind=repo&ref=a/b`),
        )
      ).status,
    ).toBe(200);
    const who = await self.GET(new Request(`${base}/agent-keys/self`));
    expect(await who.json()).toEqual({ actor: person, scopes: "person" });
  });

  it("reads the inbox and the crew, starts and stops runs, and takes an agent's skills", async () => {
    expect(
      (await inbox.GET(new Request(`${base}/projects/inbox`))).status,
    ).toBe(200);
    expect(spies.inbox).toHaveBeenCalled();
    expect((await crew.GET(new Request(`${base}/projects/crew`))).status).toBe(
      200,
    );
    expect(spies.people).toHaveBeenCalledWith(["builder-1"]);
    expect((await runs.GET(new Request(`${base}/projects/runs`))).status).toBe(
      200,
    );
    const started = await runs.POST(
      jsonRequest(
        `${base}/projects/runs`,
        JSON.stringify({
          skill: "seo",
          runner: { holderId: "builder-1", label: "koda" },
          target: { group: "Web" },
          every: "day",
        }),
      ),
    );
    expect(started.status).toBe(201);
    expect(spies.startRun).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        skill: "seo",
        target: { group: "Web" },
        every: "day",
      }),
      expect.any(Date),
    );
    expect(
      (
        await runs.POST(
          jsonRequest(
            `${base}/projects/runs`,
            JSON.stringify({ skill: "seo", target: {} }),
          ),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await run.DELETE(
          new Request(`${base}/projects/runs/r1`, { method: "DELETE" }),
          params({ runId: "r1" }),
        )
      ).status,
    ).toBe(200);
    expect(spies.stop).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "r1",
    );
    const synced = await selfSkills.PUT(
      jsonRequest(
        `${base}/agent-keys/self/skills`,
        JSON.stringify({
          skills: [
            {
              name: "seo",
              description: "Audit",
              hash: "0123456789ab",
              posts: [],
            },
          ],
        }),
        "PUT",
      ),
    );
    expect(synced.status).toBe(200);
    expect(await synced.json()).toEqual({ synced: 1 });
  });
});
