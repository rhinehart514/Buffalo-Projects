// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { RecordRuleBroken } from "@/projectRecord/core";
import * as addedStore from "@/projectRecord/addedStore";
import * as joins from "@/projectRecord/joins";
import * as lineage from "@/projectRecord/lineage";
import * as people from "@/projectRecord/people";
import * as photoStore from "@/projectRecord/photoStore";
import * as write from "@/projectRecord/read/write";
import * as readings from "@/projectRecord/readings";
import * as sourceClaims from "@/projectRecord/sourceClaimStore";
import * as starters from "@/projectRecord/starterStore";
import * as store from "@/projectRecord/store";
import * as teamLinks from "@/projectRecord/teamLinksStore";
import * as teams from "@/teams/store";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * Every project-record route, through its real handler: the gate, the
 * person-only rule, body and query parsing, and which store call it makes.
 * The store itself is covered against a real emulator in tests/projectRecord.
 */

const access = stubBuildRouteAccess();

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
  attention: [],
  activeAgents: [],
};
const person = { kind: "person", id: "builder-1" };

const photo = {
  id: "0b0e2f0e-3f0f-4c57-9d0c-7f6a5f1f2a10",
  day: "2026-12-12",
  words: "First batch",
  addedBy: "builder-2",
  addedAt: "2026-12-13T00:00:00.000Z",
};
const addedItem = {
  path: "/funding/soon",
  kind: "funding" as const,
  title: "Soon Grant",
  organization: "Fixture Fund",
  date: "2026-12-23",
  detail: "$100,000",
  addedAt: "2026-12-10T00:00:00.000Z",
  state: "open" as const,
};

const spies = {
  starters: vi
    .spyOn(starters, "readStarters")
    .mockResolvedValue(new Map([[project.id, "builder-1"]])),
  inTeam: vi
    .spyOn(teamLinks, "teamOfProjects")
    .mockResolvedValue(new Map([["p1", "t1"]])),
  teamsOf: vi.spyOn(teams, "teamsOf").mockResolvedValue([
    {
      teamId: "t1",
      uid: "builder-1",
      role: "owner",
      joinedAt: "2026-12-01T00:00:00.000Z",
    },
  ]),
  team: vi.spyOn(teams, "readTeam").mockResolvedValue({
    id: "t1",
    name: "Kiln Works",
    createdAt: "2026-12-01T00:00:00.000Z",
    organizationId: null,
  }),
  portfolio: vi
    .spyOn(store, "readPortfolio")
    .mockResolvedValue([{ project, state }]),
  create: vi.spyOn(store, "createProject").mockResolvedValue(project),
  added: vi.spyOn(addedStore, "readAdded").mockResolvedValue([addedItem]),
  photos: vi.spyOn(photoStore, "readPhotos").mockResolvedValue([photo]),
  brief: vi.spyOn(store, "readBrief").mockResolvedValue({
    project,
    sources: [],
    state,
    recent: [],
    seen: { at: null, newByOthers: 0 },
  }),
  update: vi.spyOn(store, "updateProject").mockResolvedValue(project),
  readings: vi
    .spyOn(readings, "readProjectReadings")
    .mockImplementation(async () =>
      readings.readingsFrom([], [], new Date("2026-12-14T17:00:00Z")),
    ),
  list: vi
    .spyOn(store, "listEvents")
    .mockResolvedValue({ events: [], next: null }),
  record: vi
    .spyOn(store, "recordEvents")
    .mockResolvedValue([{ id: "e1", clientId: "c1", outcome: "recorded" }]),
  attach: vi.spyOn(sourceClaims, "attachOrRelease").mockResolvedValue({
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
  // An attached repo is read before the answer; GitHub is not part of this test.
  readRepo: vi
    .spyOn(write, "readRepoInto")
    .mockRejectedValue(new Error("not read in this test")),
  detach: vi.spyOn(store, "detachSource").mockResolvedValue(undefined),
  publish: vi.spyOn(store, "setPublished").mockResolvedValue(1),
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
  lineage: vi
    .spyOn(lineage, "readLineage")
    .mockResolvedValue({ from: null, forks: [] }),
};

const base = "https://buffaloprojects.com/api";
const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});

const projects = await import("./route");
const one = await import("./[projectId]/route");
const events = await import("./[projectId]/events/route");
const sources = await import("./[projectId]/sources/route");
const publish = await import("./[projectId]/publish/route");
const lookup = await import("./lookup/route");
const keys = await import("../agent-keys/route");
const self = await import("../agent-keys/self/route");
const briefRoute = await import("./[projectId]/brief/route");

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("project record routes", () => {
  it("are closed to anyone not signed in", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await projects.GET(new Request(`${base}/projects`))).status).toBe(
      401,
    );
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
    spies.create.mockImplementationOnce(async (_db, _grant, _input, at) => ({
      ...project,
      createdAt: at.toISOString(),
    }));
    const created = await projects.POST(
      jsonRequest(
        `${base}/projects`,
        JSON.stringify({ name: "BitHustle", clientId: "grid-bithustle" }),
      ),
    );
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({
      project: { id: "p1" },
      started: true,
      sources: [],
    });
    // The same clientId again answers the first project, not a new one.
    const again = await projects.POST(
      jsonRequest(
        `${base}/projects`,
        JSON.stringify({ name: "BitHustle", clientId: "grid-bithustle" }),
      ),
    );
    expect(again.status).toBe(200);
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
    expect(spies.people).toHaveBeenCalledWith(["builder-1", "builder-2"]);
    // The measures ride with the record, so buffalo.project carries them.
    expect(await read.json()).toMatchObject({
      // What its people added from Buffalo, so an agent reads it too.
      added: [addedItem],
      photos: [photo],
      joinAsks: [],
      // Who takes people off it and deletes it.
      starter: "builder-1",
      measures: {
        connected: [],
        focus: "No source is connected, so nothing has been read yet.",
      },
    });
    expect(spies.readings).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "p1",
      expect.any(Date),
      { privateSources: true },
    );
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

  it("reads the brief as the owners' notes, as data or Markdown, with no boundaries or version header", async () => {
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
        {
          id: "b2",
          section: "problem" as const,
          text: "An old proposal",
          by: { kind: "person" as const, id: "builder-1" },
          at: "2026-12-01T00:00:00.000Z",
          state: "proposed" as const,
        },
      ],
      boundaries: { money: "never" as const },
    };
    const read = {
      project: { ...project, brief },
      sources: [],
      state: {
        ...state,
        nextStage: {
          to: "building" as const,
          items: [{ label: "A repo linked", done: false }],
        },
      },
      recent: [],
      seen: null,
      trend: [],
    };
    spies.brief.mockResolvedValueOnce(read).mockResolvedValueOnce(read);
    const md = await briefRoute.GET(
      new Request(`${base}/projects/p1/brief?format=md`),
      params({ projectId: "p1" }),
    );
    expect(md.status).toBe(200);
    expect(md.headers.get("x-buffalo-brief")).toBeNull();
    const text = await md.text();
    expect(text).toContain("- Pills get missed");
    expect(text).toContain("- A repo linked");
    expect(text).not.toMatch(/Never|Ask first|boundar/iu);

    const data = await briefRoute.GET(
      new Request(`${base}/projects/p1/brief`),
      params({ projectId: "p1" }),
    );
    const body = await data.json();
    expect(body).not.toHaveProperty("boundaries");
    expect(body).not.toHaveProperty("version");
    expect(body.notes).toEqual([brief.lines[0]]);
    expect(body.nextStage).toMatchObject({ to: "building" });

    const change = vi
      .spyOn(store, "changeBrief")
      .mockResolvedValue({ ...project, groups: [], brief });
    const posted = await briefRoute.POST(
      jsonRequest(
        `${base}/projects/p1/brief`,
        JSON.stringify({
          op: "write",
          section: "problem",
          text: "Doses",
          expectedVersion: 1,
        }),
      ),
      params({ projectId: "p1" }),
    );
    expect(posted.status).toBe(200);
    expect(change).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { op: "write", section: "problem", text: "Doses", expectedVersion: 1 },
      expect.any(Date),
    );
    const boundary = await briefRoute.POST(
      jsonRequest(
        `${base}/projects/p1/brief`,
        JSON.stringify({ op: "boundary", surface: "repo", setting: "ask" }),
      ),
      params({ projectId: "p1" }),
    );
    expect(boundary.status).toBe(400);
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

  it("attaches and detaches sources", async () => {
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
  });

  it("keeps publishing and keys to a signed-in person", async () => {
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
      { label: "koda", scopes: ["read", "record"], projectIds: null },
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

  it("answers a lookup and who a credential is", async () => {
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
});
