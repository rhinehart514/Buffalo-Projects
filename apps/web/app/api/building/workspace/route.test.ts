// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as workspace from "@/building/workspace";
import { routeOperator, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const load = vi
  .spyOn(workspace, "loadBuildWorkspace")
  .mockResolvedValue({ cycles: [] });
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/building/workspace";

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/workspace", () => {
  it("requires a builder session", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(load).not.toHaveBeenCalled();
  });

  it("loads the workspace with the caller's operator status", async () => {
    const response = await GET(new Request(url));
    await expect(response.json()).resolves.toEqual({ cycles: [] });
    expect(load).toHaveBeenLastCalledWith("builder-1", false);

    access.admin.mockResolvedValueOnce(routeOperator);
    await GET(new Request(url));
    expect(load).toHaveBeenLastCalledWith("builder-1", true);
  });
});
