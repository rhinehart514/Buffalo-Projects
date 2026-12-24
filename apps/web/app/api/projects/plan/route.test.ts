// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as start from "@/projectRecord/read/start";
import * as store from "@/projectRecord/store";
import * as teamLinks from "@/projectRecord/teamLinksStore";
import * as tableStore from "@/teams/tableStore";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";
import * as wantsStore from "@/builders/wantsStore";

const access = stubBuildRouteAccess();

const project = (id: string, name: string, role: "owner" | "editor") => ({
  id,
  name,
  line: "",
  status: "active" as const,
  visibility: "private" as const,
  members: { "builder-1": role },
  memberIds: ["builder-1"],
  createdAt: "2026-12-01T00:00:00.000Z",
  createdBy: { kind: "person" as const, id: "builder-1" },
  updatedAt: "2026-12-01T00:00:00.000Z",
  revision: 1,
});

const spies = {
  plan: vi
    .spyOn(start, "planStart")
    .mockImplementation(async (_db, _grant, input) => {
      if (input.repo === "ana/live") {
        return {
          status: "yours",
          wanted: [],
          project: { id: "p1", name: "Live", line: "" },
        };
      }
      if (input.repo === "ana/taken") {
        return {
          status: "taken",
          wanted: [],
          note: "ana/taken already belongs to another project",
        };
      }
      if (input.repo === "nope") {
        return {
          status: "invalid",
          note: "Use owner/name or a repository URL",
        };
      }
      return { status: "new", wanted: [] };
    }),
  projects: vi
    .spyOn(store, "projectsOf")
    .mockResolvedValue([
      project("p1", "Live", "owner"),
      project("p2", "Tool", "owner"),
      project("p3", "Theirs", "editor"),
    ]),
  inTeam: vi
    .spyOn(teamLinks, "teamOfProjects")
    .mockResolvedValue(new Map([["p1", "t1"]])),
  teams: vi.spyOn(tableStore, "listTeams").mockResolvedValue([
    {
      id: "t1",
      name: "Kiln Works",
      createdAt: "2026-12-01T00:00:00.000Z",
      organizationId: null,
      role: "owner",
    },
  ]),
  wants: vi.spyOn(wantsStore, "readWants").mockResolvedValue(["funding"]),
};

const route = await import("./route");
const url = "https://buffaloprojects.com/api/projects/plan";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("POST /api/projects/plan", () => {
  it("is closed to anyone not signed in", async () => {
    access.subject.mockResolvedValueOnce(null);
    const response = await route.POST(jsonRequest(url, "{}"));
    expect(response.status).toBe(401);
    expect(spies.plan).not.toHaveBeenCalled();
  });

  it("says what a start would do with each, with the person's projects, teams and wants, and starts nothing", async () => {
    const create = vi.spyOn(store, "createProject");
    const response = await route.POST(
      jsonRequest(
        url,
        JSON.stringify({
          candidates: [
            { clientId: "a", name: "Live", repo: "ana/live" },
            {
              clientId: "b",
              name: "Fresh",
              repo: "ana/fresh",
              pushedAt: "2026-12-10T00:00:00Z",
            },
            { clientId: "c", name: "Taken", repo: "ana/taken" },
            { clientId: "d", name: "Nope", repo: "nope" },
          ],
        }),
      ),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.candidates).toEqual([
      expect.objectContaining({
        clientId: "a",
        status: "yours",
        projectId: "p1",
      }),
      {
        clientId: "b",
        name: "Fresh",
        repo: "ana/fresh",
        pushedAt: "2026-12-10T00:00:00Z",
        status: "new",
        projectId: null,
        note: "Not on Buffalo Projects yet",
      },
      expect.objectContaining({
        status: "taken",
        projectId: null,
        note: "ana/taken already belongs to another project",
      }),
      expect.objectContaining({
        status: "invalid",
        note: "Use owner/name or a repository URL",
      }),
    ]);
    // Only the projects they own, each with its team.
    expect(body.projects).toEqual([
      { id: "p1", name: "Live", team: { id: "t1", name: "Kiln Works" } },
      { id: "p2", name: "Tool", team: null },
    ]);
    expect(body.teams).toEqual([
      {
        id: "t1",
        name: "Kiln Works",
        role: "owner",
        link: expect.stringContaining("/projects?team=t1"),
      },
    ]);
    expect(body.wants).toEqual(["funding"]);
    expect(create).not.toHaveBeenCalled();
  });

  it("answers just the state with no candidates, and refuses more than thirty or a field it doesn't know", async () => {
    const empty = await route.POST(jsonRequest(url, "{}"));
    expect(empty.status).toBe(200);
    expect(await empty.json()).toMatchObject({
      candidates: [],
      wants: ["funding"],
    });
    const many = Array.from({ length: 31 }, (_, i) => ({
      clientId: `c${i}`,
      name: `P${i}`,
    }));
    expect(
      (await route.POST(jsonRequest(url, JSON.stringify({ candidates: many }))))
        .status,
    ).toBe(400);
    expect(
      (
        await route.POST(
          jsonRequest(
            url,
            JSON.stringify({
              candidates: [{ clientId: "c", name: "P", ownerId: "someone" }],
            }),
          ),
        )
      ).status,
    ).toBe(400);
    expect(spies.plan).not.toHaveBeenCalled();
  });

  it("refuses a key that cannot read", async () => {
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce({
      actor: {
        kind: "agent",
        keyId: "k1abcd",
        holderId: "builder-1",
        label: "Claude",
      },
      principalId: "builder-1",
      scopes: ["record"],
      projectIds: null,
    });
    const response = await route.POST(
      new Request(url, {
        method: "POST",
        headers: {
          Authorization: "Bearer bpk_k1abcd.secretsecretsecretsecret",
          "Content-Type": "application/json",
        },
        body: "{}",
      }),
    );
    expect(response.status).toBe(403);
    expect(spies.projects).not.toHaveBeenCalled();
  });
});
