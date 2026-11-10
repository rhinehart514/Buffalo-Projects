// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  routeOperator,
  jsonRequest,
  stubBuildRouteAccess,
} from "@/test/buildRouteAccess";
import * as production from "@/weeklyProduction/service";

const access = stubBuildRouteAccess();
const list = vi.spyOn(production, "listOwnedOutputs").mockResolvedValue([]);
const execute = vi.spyOn(production, "executeProduction");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/production";
const withdraw = JSON.stringify({
  action: "withdraw",
  id: "output-1",
  expectedRevision: 1,
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/production", () => {
  it("requires team operator access for reads and writes", async () => {
    expect((await GET(new Request(url))).status).toBe(403);
    expect((await POST(jsonRequest(url, withdraw))).status).toBe(403);
    expect(list).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it("lets operators list and execute production commands", async () => {
    access.admin.mockResolvedValue(routeOperator);
    const listed = await GET(new Request(url));
    await expect(listed.json()).resolves.toEqual({ outputs: [] });
    expect(list).toHaveBeenCalledWith("builder-1");

    execute.mockResolvedValueOnce({ id: "output-1" });
    const saved = await POST(jsonRequest(url, withdraw));
    expect(saved.status).toBe(200);
    await expect(saved.json()).resolves.toEqual({ output: { id: "output-1" } });
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "withdraw", id: "output-1" }),
    );
  });
});
