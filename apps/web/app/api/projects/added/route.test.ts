// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as store from "@/projectRecord/addedStore";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/** /api/projects/added through its real handler: who, how many. */

const access = stubBuildRouteAccess();
const read = vi.spyOn(store, "readAddedAcross").mockResolvedValue({ p1: [] });
const route = await import("./route");

const ask = (projectIds: readonly string[]) =>
  route.POST(
    jsonRequest(
      "https://buffaloprojects.com/api/projects/added",
      JSON.stringify({ projectIds }),
    ),
  );

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("/api/projects/added", () => {
  it("reads every project asked for as the signed-in builder", async () => {
    const answer = await ask(["p1", "p2"]);
    expect(await answer.json()).toEqual({ added: { p1: [] } });
    expect(answer.headers.get("cache-control")).toContain("no-store");
    expect(read).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[0]?.slice(1, 3)).toEqual([
      expect.objectContaining({ principalId: "builder-1" }),
      ["p1", "p2"],
    ]);
  });

  it("refuses more than 200 projects, and an id that isn't one", async () => {
    const many = Array.from({ length: 201 }, (_, n) => `p${n}`);
    expect((await ask(many)).status).toBe(400);
    expect((await ask(["../p1"])).status).toBe(400);
    expect(read).not.toHaveBeenCalled();
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await ask(["p1"])).status).toBe(401);
    expect(read).not.toHaveBeenCalled();
  });
});
