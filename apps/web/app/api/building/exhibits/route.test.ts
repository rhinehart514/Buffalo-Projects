// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as exhibits from "@/exhibits/service";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const list = vi.spyOn(exhibits, "listOwnedExhibits").mockResolvedValue([]);
const execute = vi.spyOn(exhibits, "executeExhibit");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/exhibits";
const withdraw = JSON.stringify({
  action: "withdraw",
  id: "exhibit-1",
  expectedRevision: 3,
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("/api/building/exhibits", () => {
  it("lists exhibits only for a signed-in builder", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);

    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ exhibits: [] });
    expect(list).toHaveBeenCalledWith("builder-1");
  });

  it("executes exhibit commands and keeps failures private", async () => {
    execute.mockResolvedValueOnce({ id: "exhibit-1" });
    const withdrawn = await POST(jsonRequest(url, withdraw));
    await expect(withdrawn.json()).resolves.toEqual({
      exhibit: { id: "exhibit-1" },
    });
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "withdraw", id: "exhibit-1" }),
    );

    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    execute.mockRejectedValueOnce(new Error("firestore down"));
    expect((await POST(jsonRequest(url, withdraw))).status).toBe(503);

    const unsupported = new Request(url, { method: "POST", body: withdraw });
    expect((await POST(unsupported)).status).toBe(400);
  });
});
