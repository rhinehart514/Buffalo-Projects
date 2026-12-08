// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { RecordRuleBroken } from "@/projectRecord/core";
import * as store from "@/projectRecord/store";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/**
 * DELETE /api/projects/:id through its real handler: who may delete, and
 * that the store's delete is the one call it makes. The store's own delete
 * (sources, events, inbox) runs against the emulator in tests/projectRecord.
 */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");

const remove = vi.spyOn(store, "deleteProject").mockResolvedValue(undefined);
const route = await import("./route");

const url = "https://buffaloprojects.com/api/projects/p1";
const params = (projectId: string) => ({
  params: Promise.resolve({ projectId }),
});
const del = (headers: Record<string, string> = {}) =>
  new Request(url, { method: "DELETE", headers });

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("DELETE /api/projects/:id", () => {
  it("deletes the signed-in owner's project", async () => {
    const response = await route.DELETE(del(), params("p1"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actor: { kind: "person", id: "builder-1" },
        principalId: "builder-1",
      }),
      "p1",
    );
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await route.DELETE(del(), params("p1"))).status).toBe(401);
    expect(remove).not.toHaveBeenCalled();
  });

  it("refuses anyone who is not the project's owner", async () => {
    remove.mockRejectedValueOnce(
      new RecordRuleBroken("forbidden", "Only an owner deletes a project"),
    );
    const response = await route.DELETE(del(), params("p1"));
    expect(response.status).toBe(403);
  });

  it("says a project that is gone is gone", async () => {
    remove.mockRejectedValueOnce(
      new RecordRuleBroken("not-found", "No such project"),
    );
    expect((await route.DELETE(del(), params("p1"))).status).toBe(404);
  });

  it("never lets an agent key delete", async () => {
    vi.spyOn(store, "verifyAgentKey").mockResolvedValueOnce({
      actor: {
        kind: "agent",
        keyId: "k1abcd",
        holderId: "builder-1",
        label: "koda",
      },
      principalId: "builder-1",
      scopes: ["read", "record", "loops", "sources", "manage"],
      projectIds: null,
    });
    const response = await route.DELETE(
      del({ Authorization: "Bearer bpk_k1abcd.secretsecretsecretsecret" }),
      params("p1"),
    );
    expect(response.status).toBe(403);
    expect(remove).not.toHaveBeenCalled();
  });

  it("refuses an id that is not one", async () => {
    expect((await route.DELETE(del(), params("bad/id"))).status).toBe(400);
    expect(remove).not.toHaveBeenCalled();
  });
});
