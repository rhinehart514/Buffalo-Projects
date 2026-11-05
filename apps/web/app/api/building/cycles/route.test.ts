// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as cycles from "@/buildCycles/service";
import { BuildForbidden } from "@/lib/operationErrors";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const list = vi.spyOn(cycles, "listBuildCycles").mockResolvedValue([]);
const execute = vi.spyOn(cycles, "executeBuildCycle");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/cycles";
const pause = JSON.stringify({
  action: "pause",
  id: "cycle-1",
  expectedRevision: 2,
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/cycles", () => {
  it("rate limits and authenticates before listing", async () => {
    access.limit.mockResolvedValueOnce({ allowed: false });
    expect((await GET(new Request(url))).status).toBe(429);
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(list).not.toHaveBeenCalled();

    const response = await GET(new Request(url));
    await expect(response.json()).resolves.toEqual({ cycles: [] });
    expect(list).toHaveBeenCalledWith("builder-1");
  });

  it("executes cycle commands and hides forbidden records", async () => {
    execute.mockResolvedValueOnce({ id: "cycle-1" });
    const paused = await POST(jsonRequest(url, pause));
    expect(paused.status).toBe(200);
    await expect(paused.json()).resolves.toEqual({ cycle: { id: "cycle-1" } });
    expect(execute).toHaveBeenCalledWith("builder-1", {
      action: "pause",
      id: "cycle-1",
      expectedRevision: 2,
    });

    execute.mockRejectedValueOnce(new BuildForbidden("owner mismatch"));
    const forbidden = await POST(jsonRequest(url, pause));
    expect(forbidden.status).toBe(403);
    await expect(forbidden.json()).resolves.toEqual({
      error: "This record is unavailable",
    });
  });
});
