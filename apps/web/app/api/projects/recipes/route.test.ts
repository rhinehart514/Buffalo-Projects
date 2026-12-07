// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as recipes from "@/projectRecord/recipeStore";
import * as watches from "@/projectRecord/watchStore";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/** The recipe, watch and nightly routes, through their real handlers. */

stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");
vi.stubEnv("CRON_SECRET", "night-secret");

const noWatches = { watches: [], watchable: [], site: null };
const spies = {
  offers: vi.spyOn(recipes, "readRecipeOffers").mockResolvedValue([]),
  apply: vi.spyOn(recipes, "applyRecipe").mockResolvedValue({
    taskLoopId: "t1",
    recipe: {
      id: "p1_l1",
      projectId: "p1",
      projectName: "Kiln",
      loopId: "l1",
      title: "Security headers missing",
      words: ["headers", "missing", "security"],
      checkName: null,
      fix: "Added them",
      evidence: [],
      closedBy: { kind: "person", id: "builder-1" },
      closedAt: "2026-12-07T00:00:00.000Z",
      memberIds: ["builder-1"],
      applied: {},
    },
  }),
  read: vi.spyOn(watches, "readWatches").mockResolvedValue(noWatches),
  watch: vi.spyOn(watches, "watch").mockResolvedValue(noWatches),
  unwatch: vi.spyOn(watches, "unwatch").mockResolvedValue(noWatches),
  due: vi
    .spyOn(watches, "runDueWatches")
    .mockResolvedValue({ ran: 2, skipped: 1 }),
};

const recipeRoute = await import("./route");
const watchRoute = await import("../[projectId]/watches/route");
const cron = await import("../../cron/record-watches/route");

const base = "https://buffaloprojects.com/api";
const params = (projectId: string) => ({
  params: Promise.resolve({ projectId }),
});

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("recipe and watch routes", () => {
  it("reads offers for one project or all, and applies one", async () => {
    expect(
      (await recipeRoute.GET(new Request(`${base}/projects/recipes`))).status,
    ).toBe(200);
    expect(spies.offers).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      null,
    );
    await recipeRoute.GET(new Request(`${base}/projects/recipes?projectId=p1`));
    expect(spies.offers).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
    );
    expect(
      (
        await recipeRoute.GET(
          new Request(`${base}/projects/recipes?projectId=bad%2Fid`),
        )
      ).status,
    ).toBe(400);
    const applied = await recipeRoute.POST(
      jsonRequest(
        `${base}/projects/recipes`,
        JSON.stringify({ recipeId: "p1_l1", projectId: "p2", loopId: "l2" }),
      ),
    );
    expect(applied.status).toBe(200);
    expect(await applied.json()).toMatchObject({ taskLoopId: "t1" });
    expect(
      (
        await recipeRoute.POST(
          jsonRequest(
            `${base}/projects/recipes`,
            JSON.stringify({ recipeId: "x" }),
          ),
        )
      ).status,
    ).toBe(400);
  });

  it("watches the site or a check, stops by name, and refuses anything else", async () => {
    expect(
      (
        await watchRoute.GET(
          new Request(`${base}/projects/p1/watches`),
          params("p1"),
        )
      ).status,
    ).toBe(200);
    await watchRoute.POST(
      jsonRequest(
        `${base}/projects/p1/watches`,
        JSON.stringify({ site: true }),
      ),
      params("p1"),
    );
    expect(spies.watch).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { site: true },
      expect.any(Date),
    );
    await watchRoute.POST(
      jsonRequest(
        `${base}/projects/p1/watches`,
        JSON.stringify({ check: "seo-audit" }),
      ),
      params("p1"),
    );
    expect(spies.watch).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      { check: "seo-audit" },
      expect.any(Date),
    );
    expect(
      (
        await watchRoute.POST(
          jsonRequest(
            `${base}/projects/p1/watches`,
            JSON.stringify({ url: "http://10.0.0.1" }),
          ),
          params("p1"),
        )
      ).status,
    ).toBe(400);
    await watchRoute.DELETE(
      new Request(`${base}/projects/p1/watches?name=seo-audit`, {
        method: "DELETE",
      }),
      params("p1"),
    );
    expect(spies.unwatch).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      "p1",
      "seo-audit",
      expect.any(Date),
    );
    expect(
      (
        await watchRoute.DELETE(
          new Request(`${base}/projects/p1/watches`, { method: "DELETE" }),
          params("p1"),
        )
      ).status,
    ).toBe(400);
  });

  it("runs the night only for the scheduler", async () => {
    expect(
      (await cron.GET(new Request(`${base}/cron/record-watches`))).status,
    ).toBe(401);
    expect(spies.due).not.toHaveBeenCalled();
    const ran = await cron.GET(
      new Request(`${base}/cron/record-watches`, {
        headers: { Authorization: "Bearer night-secret" },
      }),
    );
    expect(await ran.json()).toEqual({ ran: 2, skipped: 1 });
  });
});
