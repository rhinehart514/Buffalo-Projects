// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as recordStore from "@/projectRecord/store";
import * as teamAsks from "@/teams/asks";
import * as store from "@/teams/store";
import * as table from "@/teams/tableStore";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * Every team route through its real handler: the gate, which ones only a
 * signed-in person may call (membership, columns, views), body and query
 * parsing, and which store call each makes. The stores run against the
 * emulator in tests/projectRecord/teams.integration.test.ts.
 */

const access = stubBuildRouteAccess();

const team = {
  id: "t1",
  name: "Studio",
  createdAt: "2026-12-14T00:00:00.000Z",
  organizationId: null,
};
const agentGrant = {
  actor: {
    kind: "agent" as const,
    keyId: "k1",
    holderId: "builder-1",
    label: "Koda",
  },
  principalId: "builder-1",
  scopes: ["team" as const],
  projectIds: null,
};

const spies = {
  verifyKey: vi.spyOn(recordStore, "verifyAgentKey").mockResolvedValue(null),
  teamsOf: vi.spyOn(store, "teamsOf").mockResolvedValue([]),
  create: vi.spyOn(store, "createTeam").mockResolvedValue(team),
  rename: vi.spyOn(store, "renameTeam").mockResolvedValue(team),
  remove: vi.spyOn(store, "deleteTeam").mockResolvedValue(undefined),
  invite: vi.spyOn(store, "makeInvite").mockResolvedValue({
    token: "x".repeat(32),
    invite: {
      id: "a".repeat(64),
      teamId: "t1",
      invitedBy: "builder-1",
      label: "",
      reusable: false,
      createdAt: team.createdAt,
      expiresAt: team.createdAt,
    },
  }),
  pending: vi.spyOn(store, "pendingInvites").mockResolvedValue([]),
  revoke: vi.spyOn(store, "revokeInvite").mockResolvedValue(undefined),
  linkOf: vi.spyOn(store, "joinLinkOf").mockResolvedValue(null),
  setLink: vi.spyOn(store, "setJoinLink").mockResolvedValue("y".repeat(32)),
  preview: vi
    .spyOn(store, "joinPreview")
    .mockResolvedValue({ teamId: "t1", name: "Studio", on: false }),
  join: vi
    .spyOn(store, "joinTeam")
    .mockResolvedValue({ teamId: "t1", role: "member" }),
  role: vi.spyOn(store, "setMemberRole").mockResolvedValue(undefined),
  leave: vi.spyOn(store, "leaveTeam").mockResolvedValue({ teamDeleted: false }),
  list: vi.spyOn(table, "listTeams").mockResolvedValue([]),
  read: vi.spyOn(table, "readTeamTable").mockResolvedValue({
    team: { ...team, role: "member" },
    people: [],
    columns: [],
    groupings: [],
    rows: [],
    readings: {
      reallyWorkedOn: null,
      reallyWorkedOnByWeek: [],
      reallyWorkedOnByActivity: null,
      reallyWorkedOnByActivityByWeek: [],
      daysWent: [],
      teamWeekDays: [],
    },
    view: null,
  }),
  names: vi
    .spyOn(table, "readTeamNames")
    .mockResolvedValue({ people: [], rows: [] }),
  define: vi.spyOn(table, "defineColumn").mockResolvedValue({
    id: "c1",
    name: "Busy",
    kind: "formula",
    formula: "pace >= 1",
  }),
  dropColumn: vi.spyOn(table, "removeColumn").mockResolvedValue(undefined),
  group: vi.spyOn(table, "saveGrouping").mockResolvedValue({
    id: "g1",
    name: "All",
    filter: null,
    sort: [],
    groupBy: null,
  }),
  dropGroup: vi.spyOn(table, "removeGrouping").mockResolvedValue(undefined),
  write: vi.spyOn(table, "writeValue").mockResolvedValue(null),
  moveIn: vi.spyOn(table, "moveProjectIn").mockResolvedValue(undefined),
  moveOut: vi.spyOn(table, "takeProjectOut").mockResolvedValue(undefined),
  ask: vi.spyOn(teamAsks, "askTeamChange").mockResolvedValue({
    asked: [],
    team: null,
  }),
};

const base = "https://buffaloprojects.com/api/teams";
const params = <T extends Record<string, string>>(value: T) => ({
  params: Promise.resolve(value),
});
const keyed = (url: string, init: RequestInit = {}) =>
  new Request(url, {
    ...init,
    headers: {
      authorization: "Bearer bpk_k1abcd.secretsecretsecretsecret",
      "content-type": "application/json",
    },
  });

const teams = await import("../route");
const one = await import("../[teamId]/route");
const invites = await import("../[teamId]/invites/route");
const joinLink = await import("../[teamId]/join-link/route");
const join = await import("../join/route");
const members = await import("../[teamId]/members/[uid]/route");
const projects = await import("../[teamId]/projects/[projectId]/route");
const columns = await import("../[teamId]/columns/route");
const groupings = await import("../[teamId]/groupings/route");
const values = await import("../[teamId]/values/route");
const teamAsk = await import("../[teamId]/asks/route");
const looseAsk = await import("../asks/route");

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("team routes", () => {
  it("are closed to anyone not signed in", async () => {
    access.subject.mockResolvedValue(null);
    try {
      expect(
        (await one.GET(new Request(`${base}/t1`), params({ teamId: "t1" })))
          .status,
      ).toBe(401);
      expect((await teams.POST(jsonRequest(base, '{"name":"S"}'))).status).toBe(
        401,
      );
    } finally {
      access.subject.mockResolvedValue({
        uid: "builder-1",
        email: "builder@example.org",
        emailVerified: true,
        isAdmin: false,
      });
    }
    expect(spies.read).not.toHaveBeenCalled();
    expect(spies.create).not.toHaveBeenCalled();
  });

  it("start a team for a person, and read its table with a saved view", async () => {
    const created = await teams.POST(jsonRequest(base, '{"name":"Studio"}'));
    expect(created.status).toBe(201);
    expect(spies.create).toHaveBeenCalledWith(
      expect.anything(),
      "builder-1",
      "Studio",
      expect.any(Date),
    );
    expect((await teams.POST(jsonRequest(base, '{"name":""}'))).status).toBe(
      400,
    );
    const read = await one.GET(
      new Request(`${base}/t1?grouping=g1`),
      params({ teamId: "t1" }),
    );
    expect(read.status).toBe(200);
    expect(spies.read).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "t1",
      expect.any(Date),
      { groupingId: "g1" },
    );
    expect(
      (
        await one.GET(
          new Request(`${base}/bad%2Fid`),
          params({ teamId: "bad/id" }),
        )
      ).status,
    ).toBe(400);
  });

  it("read only names and project ids when that is all a screen asks for", async () => {
    const read = (query: string) =>
      one.GET(new Request(`${base}/t1?${query}`), params({ teamId: "t1" }));
    const light = await read("fields=names");
    expect(await light.json()).toEqual({ people: [], rows: [] });
    expect(spies.names).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "t1",
      expect.any(Date),
    );
    expect(spies.read).not.toHaveBeenCalled();
    expect((await read("fields=everything")).status).toBe(400);
  });

  it("let an agent key list teams, read the table and write a value, and nothing else", async () => {
    spies.verifyKey.mockResolvedValue(agentGrant);
    expect((await teams.GET(keyed(base))).status).toBe(200);
    expect(spies.list).toHaveBeenCalledWith(expect.anything(), agentGrant);
    expect(
      (await one.GET(keyed(`${base}/t1`), params({ teamId: "t1" }))).status,
    ).toBe(200);
    const wrote = await values.PUT(
      keyed(`${base}/t1/values`, {
        method: "PUT",
        body: JSON.stringify({ columnId: "c1", projectId: "p1", value: 3 }),
      }),
      params({ teamId: "t1" }),
    );
    expect(wrote.status).toBe(200);
    expect(spies.write).toHaveBeenCalledWith(
      expect.anything(),
      agentGrant,
      "t1",
      { columnId: "c1", projectId: "p1", value: 3 },
      expect.any(Date),
    );
    // Every change to the team or who is on it is a signed-in person's.
    const refused = [
      await teams.POST(
        keyed(base, { method: "POST", body: '{"name":"Agent team"}' }),
      ),
      await one.PATCH(
        keyed(`${base}/t1`, { method: "PATCH", body: '{"name":"X"}' }),
        params({ teamId: "t1" }),
      ),
      await one.DELETE(
        keyed(`${base}/t1`, { method: "DELETE" }),
        params({ teamId: "t1" }),
      ),
      await invites.POST(
        keyed(`${base}/t1/invites`, { method: "POST", body: "{}" }),
        params({ teamId: "t1" }),
      ),
      await joinLink.PUT(
        keyed(`${base}/t1/join-link`, { method: "PUT" }),
        params({ teamId: "t1" }),
      ),
      await join.POST(
        keyed(`${base}/join`, {
          method: "POST",
          body: JSON.stringify({ token: "z".repeat(32) }),
        }),
      ),
      await members.DELETE(
        keyed(`${base}/t1/members/u2`, { method: "DELETE" }),
        params({ teamId: "t1", uid: "u2" }),
      ),
      await members.PATCH(
        keyed(`${base}/t1/members/u2`, {
          method: "PATCH",
          body: '{"role":"owner"}',
        }),
        params({ teamId: "t1", uid: "u2" }),
      ),
      await projects.PUT(
        keyed(`${base}/t1/projects/p1`, { method: "PUT" }),
        params({ teamId: "t1", projectId: "p1" }),
      ),
      await columns.POST(
        keyed(`${base}/t1/columns`, {
          method: "POST",
          body: '{"name":"X","kind":"value","valueType":"text"}',
        }),
        params({ teamId: "t1" }),
      ),
      await groupings.POST(
        keyed(`${base}/t1/groupings`, { method: "POST", body: '{"name":"X"}' }),
        params({ teamId: "t1" }),
      ),
    ];
    for (const response of refused) {
      expect(response.status).toBe(403);
    }
    for (const spy of [
      spies.create,
      spies.rename,
      spies.remove,
      spies.invite,
      spies.setLink,
      spies.join,
      spies.leave,
      spies.role,
      spies.moveIn,
      spies.define,
      spies.group,
    ]) {
      expect(spy).not.toHaveBeenCalled();
    }
    spies.verifyKey.mockResolvedValue(null);
  });

  it("make, list and take back invites, and turn the join link on and off", async () => {
    const made = await invites.POST(
      jsonRequest(`${base}/t1/invites`, '{"label":"Bo"}'),
      params({ teamId: "t1" }),
    );
    expect(made.status).toBe(201);
    expect(spies.invite).toHaveBeenCalledWith(
      expect.anything(),
      "builder-1",
      "t1",
      "Bo",
      expect.any(Date),
    );
    expect(
      (
        await invites.GET(
          new Request(`${base}/t1/invites`),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await invites.DELETE(
          new Request(`${base}/t1/invites?id=${"a".repeat(64)}`, {
            method: "DELETE",
          }),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await invites.DELETE(
          new Request(`${base}/t1/invites?id=nope`, { method: "DELETE" }),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(400);
    const on = await joinLink.PUT(
      new Request(`${base}/t1/join-link`, { method: "PUT" }),
      params({ teamId: "t1" }),
    );
    expect(await on.json()).toEqual({ token: "y".repeat(32) });
    expect(spies.setLink).toHaveBeenLastCalledWith(
      expect.anything(),
      "builder-1",
      "t1",
      true,
      expect.any(Date),
    );
    await joinLink.DELETE(
      new Request(`${base}/t1/join-link`, { method: "DELETE" }),
      params({ teamId: "t1" }),
    );
    expect(spies.setLink).toHaveBeenLastCalledWith(
      expect.anything(),
      "builder-1",
      "t1",
      false,
      expect.any(Date),
    );
    expect(
      (
        await joinLink.GET(
          new Request(`${base}/t1/join-link`),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(200);
  });

  it("preview and accept a link, set a role, leave, and move a project in and out", async () => {
    const token = "z".repeat(32);
    expect(
      (await join.GET(new Request(`${base}/join?token=${token}`))).status,
    ).toBe(200);
    expect(
      (await join.GET(new Request(`${base}/join?token=short`))).status,
    ).toBe(400);
    expect(
      (await join.POST(jsonRequest(`${base}/join`, JSON.stringify({ token }))))
        .status,
    ).toBe(200);
    expect(spies.join).toHaveBeenCalledWith(
      expect.anything(),
      "builder-1",
      token,
      expect.any(Date),
    );
    await members.PATCH(
      jsonRequest(`${base}/t1/members/u2`, '{"role":"owner"}', "PATCH"),
      params({ teamId: "t1", uid: "u2" }),
    );
    expect(spies.role).toHaveBeenCalledWith(
      expect.anything(),
      "builder-1",
      "t1",
      "u2",
      "owner",
    );
    await members.DELETE(
      new Request(`${base}/t1/members/builder-1`, { method: "DELETE" }),
      params({ teamId: "t1", uid: "builder-1" }),
    );
    expect(spies.leave).toHaveBeenCalledWith(
      expect.anything(),
      "builder-1",
      "t1",
      "builder-1",
    );
    await projects.PUT(
      new Request(`${base}/t1/projects/p1`, { method: "PUT" }),
      params({ teamId: "t1", projectId: "p1" }),
    );
    await projects.DELETE(
      new Request(`${base}/t1/projects/p1`, { method: "DELETE" }),
      params({ teamId: "t1", projectId: "p1" }),
    );
    expect(spies.moveIn).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "t1",
      "p1",
      expect.any(Date),
    );
    expect(spies.moveOut).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "t1",
      "p1",
    );
  });

  it("define and remove columns and views, and refuse a value of the wrong shape", async () => {
    const made = await columns.POST(
      jsonRequest(
        `${base}/t1/columns`,
        '{"name":"Busy","kind":"formula","formula":"pace >= 1"}',
      ),
      params({ teamId: "t1" }),
    );
    expect(made.status).toBe(201);
    expect(
      (
        await columns.POST(
          jsonRequest(`${base}/t1/columns`, '{"name":"X","kind":"code"}'),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(400);
    await columns.DELETE(
      new Request(`${base}/t1/columns?id=c1`, { method: "DELETE" }),
      params({ teamId: "t1" }),
    );
    expect(spies.dropColumn).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "t1",
      "c1",
    );
    const view = await groupings.POST(
      jsonRequest(
        `${base}/t1/groupings`,
        JSON.stringify({
          name: "Moving",
          filter: "pace >= 1",
          sort: [{ key: "daysWorked", direction: "desc" }],
          groupBy: "column:c1",
        }),
      ),
      params({ teamId: "t1" }),
    );
    expect(view.status).toBe(201);
    expect(
      (
        await groupings.POST(
          jsonRequest(
            `${base}/t1/groupings`,
            JSON.stringify({
              name: "x",
              sort: [{ key: "salary", direction: "up" }],
            }),
          ),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(400);
    await groupings.DELETE(
      new Request(`${base}/t1/groupings?id=g1`, { method: "DELETE" }),
      params({ teamId: "t1" }),
    );
    expect(spies.dropGroup).toHaveBeenCalled();
    expect(
      (
        await values.PUT(
          jsonRequest(
            `${base}/t1/values`,
            JSON.stringify({
              columnId: "c1",
              projectId: "p1",
              value: { a: 1 },
            }),
            "PUT",
          ),
          params({ teamId: "t1" }),
        )
      ).status,
    ).toBe(400);
    expect(spies.write).not.toHaveBeenCalled();
  });

  it("take a key's asks: put-in and column on a team, start and join without one", async () => {
    spies.verifyKey.mockResolvedValue(agentGrant);
    const onTeam = await teamAsk.POST(
      keyed(`${base}/t1/asks`, {
        method: "POST",
        body: JSON.stringify({ kind: "put-in", projectIds: ["p1"] }),
      }),
      params({ teamId: "t1" }),
    );
    expect(onTeam.status).toBe(201);
    expect(spies.ask).toHaveBeenLastCalledWith(
      expect.anything(),
      agentGrant,
      "t1",
      { kind: "put-in", projectIds: ["p1"] },
      expect.any(Date),
    );
    const start = await looseAsk.POST(
      keyed(`${base}/asks`, {
        method: "POST",
        body: JSON.stringify({
          kind: "start",
          name: " Studio ",
          projectIds: ["p1", "p2"],
        }),
      }),
    );
    expect(start.status).toBe(201);
    expect(spies.ask).toHaveBeenLastCalledWith(
      expect.anything(),
      agentGrant,
      null,
      { kind: "start", name: "Studio", projectIds: ["p1", "p2"] },
      expect.any(Date),
    );
    spies.ask.mockResolvedValueOnce({
      join: {
        name: "Studio",
        on: false,
        link: `https://buffaloprojects.com/projects?join=${"z".repeat(32)}`,
        note: "Give your person this link",
      },
    });
    const join = await looseAsk.POST(
      keyed(`${base}/asks`, {
        method: "POST",
        body: JSON.stringify({ kind: "join", link: "z".repeat(32) }),
      }),
    );
    expect(join.status).toBe(200);
    expect(await join.json()).toMatchObject({ join: { name: "Studio" } });
    // A malformed ask never reaches the store; no route joins anyone.
    for (const body of [
      { kind: "start", name: "", projectIds: ["p1"] },
      { kind: "start", name: "Studio", projectIds: [] },
      { kind: "join", link: "" },
      { kind: "join", link: "x".repeat(501) },
    ]) {
      expect(
        (
          await looseAsk.POST(
            keyed(`${base}/asks`, {
              method: "POST",
              body: JSON.stringify(body),
            }),
          )
        ).status,
      ).toBe(400);
    }
    expect(spies.ask).toHaveBeenCalledTimes(3);
    expect(spies.join).not.toHaveBeenCalled();
    expect(spies.create).not.toHaveBeenCalled();
    spies.verifyKey.mockResolvedValue(null);
  });
});
