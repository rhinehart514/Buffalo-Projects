// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { agentTaskSchema } from "@/agentDelegation/contracts";
import * as delegation from "@/agentDelegation/service";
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

const sync = vi.spyOn(real, "syncAgentTask").mockResolvedValue(task);
const { POST } = await import("./route");
const url = "https://buffaloprojects.com/api/agent-tasks/sync";

describe("/api/agent-tasks/sync", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect(
      (
        await POST(
          jsonRequest(
            url,
            JSON.stringify({ project: reference, taskId: "task_1" }),
          ),
        )
      ).status,
    ).toBe(401);
  });

  it("asks the platform how a task is going", async () => {
    const response = await POST(
      jsonRequest(
        url,
        JSON.stringify({ project: reference, taskId: "task_1" }),
      ),
    );
    expect(response.status).toBe(200);
    expect(sync).toHaveBeenCalledWith("builder-1", reference, "task_1");
    expect((await POST(jsonRequest(url, "{}"))).status).toBe(400);
  });
});
