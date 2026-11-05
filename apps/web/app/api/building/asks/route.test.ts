// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BuildConflict } from "@/lib/operationErrors";
import * as asks from "@/projectAsks/service";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const list = vi.spyOn(asks, "listOwnedAsks").mockResolvedValue([]);
const execute = vi.spyOn(asks, "executeAsk");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/asks";
const publish = JSON.stringify({
  action: "publish",
  id: "ask-1",
  expectedRevision: 1,
  approveExactContent: true,
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/asks", () => {
  it("requires a builder session before listing", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  it("lists the signed-in builder's asks", async () => {
    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ asks: [] });
    expect(list).toHaveBeenCalledWith("builder-1");
  });

  it("executes a valid command and maps conflicts and invalid bodies", async () => {
    execute.mockResolvedValueOnce({ id: "ask-1" });
    const saved = await POST(jsonRequest(url, publish));
    expect(saved.status).toBe(200);
    await expect(saved.json()).resolves.toEqual({ ask: { id: "ask-1" } });
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "publish", id: "ask-1" }),
    );

    execute.mockRejectedValueOnce(new BuildConflict("Revision changed"));
    expect((await POST(jsonRequest(url, publish))).status).toBe(409);

    expect((await POST(jsonRequest(url, "{}"))).status).toBe(400);
  });
});
