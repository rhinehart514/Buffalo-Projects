// @vitest-environment node
import { recordProjectSchema, type AgentScope } from "@buffalo/schema";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { authorize, foldState, type ActorGrant } from "@/projectRecord/core";
import * as people from "@/projectRecord/people";
import * as store from "@/projectRecord/store";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * GET /api/projects/:id/board through its real handler and the real board
 * read: the store's reads are faked at the edge but still run the one
 * authorization rule, so who may read it is decided where it is in
 * production. The board's own content is tested in projectRecord/board.test.ts.
 */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1,outsider");

const NOW = new Date("2026-12-10T17:00:00Z");
const project = recordProjectSchema.parse({
  id: "p1",
  name: "rentcheck",
  status: "active",
  visibility: "private",
  members: { "builder-1": "owner" },
  memberIds: ["builder-1"],
  createdAt: "2026-12-01T00:00:00.000Z",
  createdBy: { kind: "person", id: "builder-1" },
  updatedAt: "2026-12-01T00:00:00.000Z",
  revision: 1,
});

const readBrief = vi
  .spyOn(store, "readBrief")
  .mockImplementation(async (_db, grant, projectId) => {
    authorize(grant, { ...project, id: projectId }, "read");
    return {
      project,
      sources: [],
      state: foldState({
        project,
        sources: [],
        events: [],
        openLoops: [],
        now: NOW,
      }),
      openLoops: [],
      recent: [],
      trend: [],
      seen: null,
      briefReads: [],
    };
  });
vi.spyOn(store, "readSubmissions").mockImplementation(
  async (_db, grant, projectId) => {
    authorize(grant, { ...project, id: projectId }, "read");
    return [];
  },
);
vi.spyOn(store, "listAgentKeys").mockResolvedValue([]);
vi.spyOn(store, "readEventsSince").mockResolvedValue([]);
vi.spyOn(store, "readLatestOfKind").mockResolvedValue([]);
vi.spyOn(people, "readPeople").mockResolvedValue({
  "builder-1": { name: "Maya Ortiz", initials: "MO", photo: null },
});
const route = await import("./route");

const params = { params: Promise.resolve({ projectId: "p1" }) };
const KEY = "Bearer bpk_k1abcd.secretsecretsecretsecret";
const get = (headers: Record<string, string> = {}) =>
  new Request("https://buffaloprojects.com/api/projects/p1/board", {
    headers,
  });

function agentKey(
  over: { scopes?: AgentScope[]; projectIds?: string[] | null } = {},
): ActorGrant {
  return {
    actor: {
      kind: "agent",
      keyId: "k1abcd",
      holderId: "builder-1",
      label: "Claude",
    },
    principalId: "builder-1",
    scopes: over.scopes ?? ["read"],
    projectIds: over.projectIds === undefined ? ["p1"] : over.projectIds,
  };
}

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("GET /api/projects/:id/board", () => {
  it("gives a member the board, with themselves as You", async () => {
    const response = await route.GET(get(), params);
    expect(response.status).toBe(200);
    const board = await response.json();
    expect(board.projectId).toBe("p1");
    expect(board.lanes[0]).toMatchObject({
      key: "builder-1",
      name: "You",
      you: true,
    });
    expect(board.money).toEqual(
      expect.objectContaining({ noFacts: true, total: expect.any(Number) }),
    );
  });

  it("gives a key scoped to the project the board, by name", async () => {
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce(agentKey());
    const response = await route.GET(get({ Authorization: KEY }), params);
    expect(response.status).toBe(200);
    const board = await response.json();
    expect(board.lanes[0]).toMatchObject({
      key: "builder-1",
      name: "Maya Ortiz",
      you: false,
    });
  });

  it("is unavailable to someone not on the project", async () => {
    access.subject.mockResolvedValueOnce({
      uid: "outsider",
      email: "outsider@example.org",
      emailVerified: true,
      isAdmin: false,
    });
    expect((await route.GET(get(), params)).status).toBe(404);
  });

  it("is unavailable to a key scoped to other projects", async () => {
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce(
      agentKey({ projectIds: ["p2"] }),
    );
    expect((await route.GET(get({ Authorization: KEY }), params)).status).toBe(
      404,
    );
  });

  it("refuses a key without read", async () => {
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce(
      agentKey({ scopes: ["record"] }),
    );
    expect((await route.GET(get({ Authorization: KEY }), params)).status).toBe(
      403,
    );
  });

  it("refuses a revoked key before reading anything", async () => {
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce(null);
    expect((await route.GET(get({ Authorization: KEY }), params)).status).toBe(
      401,
    );
    expect(readBrief).not.toHaveBeenCalled();
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await route.GET(get(), params)).status).toBe(401);
    expect(readBrief).not.toHaveBeenCalled();
  });

  it("refuses an id that is not one", async () => {
    const response = await route.GET(get(), {
      params: Promise.resolve({ projectId: "bad/id" }),
    });
    expect(response.status).toBe(400);
    expect(readBrief).not.toHaveBeenCalled();
  });
});
