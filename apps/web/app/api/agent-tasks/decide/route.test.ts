// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { agentTaskSchema } from "@/agentDelegation/contracts";
import * as delegation from "@/agentDelegation/service";
import { BuildInvalid } from "@/building/store";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const access = stubBuildRouteAccess();
const real = delegation.createDelegationService({
  database: createFirestoreFixture().db,
  runners: new Map(),
  drafts: { write: async () => "entry" },
  now: () => new Date(),
});
vi.spyOn(delegation, "delegation").mockResolvedValue(real);
const reference = { ownerId: "jacob", projectId: "bp" };
const at = "2026-10-05T12:00:00.000Z";
const task = agentTaskSchema.parse({
  id: "task_1",
  ownerId: "jacob",
  projectId: "bp",
  moveId: "m-email",
  moveText: "Email",
  goalIds: ["g"],
  repo: "a/b",
  note: null,
  requestedBy: "builder-1",
  connectionId: "conn_1",
  connectionOwnerId: "builder-1",
  runner: "fake",
  status: "started",
  externalId: "x",
  externalUrl: null,
  artifactUrl: null,
  summary: null,
  reviewDraftId: null,
  revision: 2,
  createdAt: at,
  updatedAt: at,
  history: [],
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

const decide = vi.spyOn(real, "decideAgentTask").mockResolvedValue(task);
const { POST } = await import("./route");
const url = "https://buffaloprojects.com/api/agent-tasks/decide";

describe("/api/agent-tasks/decide", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    const body = JSON.stringify({
      project: reference,
      taskId: "task_1",
      expectedRevision: 1,
      decision: "start",
    });
    expect((await POST(jsonRequest(url, body))).status).toBe(401);
  });

  it("passes a decision and a returned result through", async () => {
    const start = JSON.stringify({
      project: reference,
      taskId: "task_1",
      expectedRevision: 1,
      decision: "start",
    });
    expect((await POST(jsonRequest(url, start))).status).toBe(200);
    expect(decide).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ decision: "start" }),
    );
    const returned = JSON.stringify({
      project: reference,
      taskId: "task_1",
      expectedRevision: 2,
      decision: "returned",
      artifactUrl: "https://github.com/a/b/pull/1",
    });
    expect((await POST(jsonRequest(url, returned))).status).toBe(200);
  });

  it("maps authority errors and refuses a returned result without a URL", async () => {
    decide.mockRejectedValueOnce(
      new BuildInvalid("Only the agent's owner can start it"),
    );
    const start = JSON.stringify({
      project: reference,
      taskId: "task_1",
      expectedRevision: 1,
      decision: "start",
    });
    const refused = await POST(jsonRequest(url, start));
    expect(refused.status).toBe(400);
    await expect(refused.json()).resolves.toEqual({
      error: "Only the agent's owner can start it",
    });
    const missing = JSON.stringify({
      project: reference,
      taskId: "task_1",
      expectedRevision: 2,
      decision: "returned",
    });
    expect((await POST(jsonRequest(url, missing))).status).toBe(400);
  });
});
