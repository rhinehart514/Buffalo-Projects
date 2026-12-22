// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as store from "@/projectRecord/addedStore";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/** /api/projects/:id/added through its real handlers: who, which page, which way. */

const access = stubBuildRouteAccess();
const read = vi.spyOn(store, "readAdded").mockResolvedValue([]);
const add = vi.spyOn(store, "addToProject").mockResolvedValue(undefined);
const remove = vi.spyOn(store, "takeOffProject").mockResolvedValue(undefined);
const route = await import("./route");

const params = { params: Promise.resolve({ projectId: "p1" }) };
const url = "https://buffaloprojects.com/api/projects/p1/added";
const request = (method: "PUT" | "DELETE", path: string) =>
  new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
const builder = expect.objectContaining({ principalId: "builder-1" });

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("/api/projects/:id/added", () => {
  it("reads, adds and takes off as the signed-in builder", async () => {
    const path = "/funding/buffalo-angels";
    expect((await route.GET(new Request(url), params)).status).toBe(200);
    expect((await route.PUT(request("PUT", path), params)).status).toBe(200);
    expect((await route.DELETE(request("DELETE", path), params)).status).toBe(
      200,
    );
    expect(read.mock.calls[0]?.slice(1, 3)).toEqual([builder, "p1"]);
    expect(add.mock.calls[0]?.slice(1, 4)).toEqual([builder, "p1", path]);
    expect(remove.mock.calls[0]?.slice(1, 4)).toEqual([builder, "p1", path]);
  });

  it("refuses a page that isn't one listing", async () => {
    for (const path of ["/jobs", "https://example.com/jobs/one"]) {
      expect((await route.PUT(request("PUT", path), params)).status).toBe(400);
    }
    expect(add).not.toHaveBeenCalled();
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    const path = "/funding/buffalo-angels";
    expect((await route.PUT(request("PUT", path), params)).status).toBe(401);
    expect(add).not.toHaveBeenCalled();
  });
});
