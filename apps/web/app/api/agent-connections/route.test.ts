// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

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

const list = vi
  .spyOn(real, "listAgentConnections")
  .mockResolvedValue([connection]);
const connect = vi.spyOn(real, "connectAgent").mockResolvedValue(connection);
const revoke = vi.spyOn(real, "revokeAgent").mockResolvedValue();
const { DELETE, GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/agent-connections";

describe("/api/agent-connections", () => {
  it("requires a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  it("lists connections with the routine prompt and never a secret", async () => {
    const response = await GET(new Request(url));
    const body = await response.json();
    expect(body.connections).toEqual([connection]);
    expect(body.claudeRoutinePrompt).toContain("routine-fire-payload");
    expect(JSON.stringify(body)).not.toContain("encrypted");
  });

  it("connects an agent and validates the credential", async () => {
    const good = JSON.stringify({
      label: "Mine",
      repos: ["a/b"],
      credential: { runner: "cursor-cloud", apiKey: "key_0123456789" },
    });
    expect((await POST(jsonRequest(url, good))).status).toBe(200);
    expect(connect).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ label: "Mine" }),
    );
    const bad = JSON.stringify({
      label: "Mine",
      repos: ["not a repo"],
      credential: { runner: "fake" },
    });
    expect((await POST(jsonRequest(url, bad))).status).toBe(400);
  });

  it("revokes a connection", async () => {
    const response = await DELETE(
      jsonRequest(url, JSON.stringify({ connectionId: "conn_1" }), "DELETE"),
    );
    expect(response.status).toBe(200);
    expect(revoke).toHaveBeenCalledWith("builder-1", "conn_1");
  });
});
