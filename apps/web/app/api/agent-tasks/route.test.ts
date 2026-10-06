// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as delegation from "@/agentDelegation/service";
import { BuildConflict } from "@/building/store";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const access = stubBuildRouteAccess();
const real = delegation.createDelegationService({
  database: createFirestoreFixture().db,
  runners: new Map(),
  drafts: { write: async () => "entry" },
  now: () => new Date(),
});
const service = {
  listAgentTasks: vi.spyOn(real, "listAgentTasks").mockResolvedValue([]),
  requestAgentTask: vi.spyOn(real, "requestAgentTask"),
};
vi.spyOn(delegation, "delegation").mockResolvedValue(real);
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/agent-tasks";
const project = { ownerId: "jacob", projectId: "bp" };
const body = JSON.stringify({
  project,
  moveId: "m-email",
  connectionOwnerId: "builder-1",
  connectionId: "conn_1",
  repo: "rhinehart514/Buffalo-Projects",
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

async function sampleTask() {
  const { agentTaskSchema } = await import("@/agentDelegation/contracts");
  const at = "2026-10-05T12:00:00.000Z";
  return agentTaskSchema.parse({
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
    status: "proposed",
    externalId: null,
    externalUrl: null,
    artifactUrl: null,
    summary: null,
    reviewDraftId: null,
    revision: 1,
    createdAt: at,
    updatedAt: at,
    history: [],
  });
}

describe("/api/agent-tasks", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp`))).status,
    ).toBe(401);
  });

  it("lists a Project's tasks for the signed-in builder", async () => {
    const response = await GET(
      new Request(`${url}?ownerId=jacob&projectId=bp`),
    );
    expect(response.status).toBe(200);
    expect(service.listAgentTasks).toHaveBeenCalledWith("builder-1", project);
  });

  it("requests a task and maps conflicts and bad bodies", async () => {
    service.requestAgentTask.mockResolvedValueOnce(await sampleTask());
    expect((await POST(jsonRequest(url, body))).status).toBe(200);
    service.requestAgentTask.mockRejectedValueOnce(
      new BuildConflict("changed"),
    );
    expect((await POST(jsonRequest(url, body))).status).toBe(409);
    expect((await POST(jsonRequest(url, "{}"))).status).toBe(400);
  });
});
