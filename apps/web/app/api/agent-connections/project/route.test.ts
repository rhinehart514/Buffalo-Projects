// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as delegation from "@/agentDelegation/service";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";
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
const connection = {
  id: "conn_1",
  builderId: "builder-1",
  runner: "fake" as const,
  label: "Mine",
  repos: ["a/b"],
  createdAt: at,
};

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

const listProject = vi
  .spyOn(real, "listProjectConnections")
  .mockResolvedValue([connection]);
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/agent-connections/project";

describe("/api/agent-connections/project", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect(
      (await GET(new Request(`${url}?ownerId=jacob&projectId=bp`))).status,
    ).toBe(401);
  });

  it("lists the Project owners' connections", async () => {
    const response = await GET(
      new Request(`${url}?ownerId=jacob&projectId=bp`),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      connections: [connection],
    });
    expect(listProject).toHaveBeenCalledWith("builder-1", reference);
  });
});
