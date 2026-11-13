import { describe, expect, it } from "vitest";

import {
  NOW,
  routed,
  vercelLatest,
  vercelProjects,
  vercelTimeseries,
  vercelWeek,
} from "./fixtures";
import {
  listVercelProjects,
  readVercel,
  suggestProject,
  verifyVercel,
} from "./vercel";

const TOKEN = "A1b2C3d4E5f6G7h8I9j0K1l2";
const mapping = { external: "prj_1", name: "buffalo-app", repo: "me/app" };

const answers = {
  "/v6/deployments": (url: URL) =>
    url.searchParams.get("target") === "production" ? vercelLatest : vercelWeek,
  "/api/web/insights/timeseries": vercelTimeseries,
};

describe("reading Vercel", () => {
  it("posts the latest production deploy, failed deploys in 7 days and visitors", async () => {
    const { fetchImpl, asked, headers } = routed(answers);
    const { checks } = await readVercel({
      token: TOKEN,
      teamId: "team_abc",
      mappings: [mapping],
      now: NOW,
      fetchImpl,
    });
    const by = Object.fromEntries(
      checks.map((check) => [check.analysis, check]),
    );
    expect(by["vercel-deploy"]).toMatchObject({
      repo: "me/app",
      verdict: "Live",
      tone: "yes",
      runBy: "Vercel",
      source: "Vercel · 4 deploys in 7 days",
    });
    expect(by["vercel-deploy"]?.detail).toContain("5 hours ago");
    expect(by["vercel-failed"]).toMatchObject({
      verdict: "2 failed",
      tone: "if",
      measure: { value: 2, unit: "", better: "lower" },
    });
    expect(by["vercel-visitors"]).toMatchObject({
      measure: { value: 32, unit: "", better: "higher" },
      source: "Vercel Web Analytics · 30 days",
    });
    // Scoped to the project and team; the week starts seven days back.
    const week = asked.find((url) => url.searchParams.has("since"));
    expect(week?.searchParams.get("projectId")).toBe("prj_1");
    expect(week?.searchParams.get("teamId")).toBe("team_abc");
    expect(Number(week?.searchParams.get("since"))).toBe(
      NOW.getTime() - 7 * 86_400_000,
    );
    expect(headers[0]?.get("authorization")).toBe(`Bearer ${TOKEN}`);
    expect(JSON.stringify(checks)).not.toContain(TOKEN);
  });

  it("calls a failed latest deploy failed, and drops visitors when analytics isn't there", async () => {
    const { fetchImpl } = routed({
      "/v6/deployments": (url: URL) =>
        url.searchParams.get("target") === "production"
          ? {
              deployments: [
                { state: "ERROR", created: NOW.getTime() - 60_000 },
              ],
            }
          : { deployments: [] },
      "/api/web/insights/timeseries": new Response("{}", { status: 403 }),
    });
    const { checks } = await readVercel({
      token: TOKEN,
      mappings: [mapping],
      now: NOW,
      fetchImpl,
    });
    expect(checks.map((check) => check.analysis)).toEqual([
      "vercel-deploy",
      "vercel-failed",
    ]);
    expect(checks[0]).toMatchObject({ verdict: "Failed", tone: "no" });
    expect(checks[1]).toMatchObject({ verdict: "0 failed", tone: "yes" });
  });

  it("notes a project that is gone and still reads the rest", async () => {
    const { fetchImpl } = routed({
      "/v6/deployments": (url: URL) =>
        url.searchParams.get("projectId") === "prj_gone"
          ? new Response("{}", { status: 404 })
          : url.searchParams.get("target") === "production"
            ? vercelLatest
            : vercelWeek,
    });
    const { checks, notes } = await readVercel({
      token: TOKEN,
      mappings: [
        { external: "prj_gone", name: "old", repo: "me/old" },
        mapping,
      ],
      now: NOW,
      fetchImpl,
    });
    expect(notes).toEqual(["old is gone from Vercel."]);
    expect(checks.every((check) => check.repo === "me/app")).toBe(true);
  });

  it("fails as rejected when Vercel refuses the token", async () => {
    const { fetchImpl } = routed({
      "/v6/deployments": new Response("{}", { status: 403 }),
    });
    await expect(
      readVercel({ token: TOKEN, mappings: [mapping], now: NOW, fetchImpl }),
    ).rejects.toMatchObject({ kind: "rejected" });
  });
});

describe("mapping Vercel projects to the person's own", () => {
  it("suggests by repository, then by address, else nothing", async () => {
    const { fetchImpl } = routed({ "/v9/projects": vercelProjects });
    const remote = await listVercelProjects(TOKEN, undefined, fetchImpl);
    expect(remote).toEqual([
      {
        id: "prj_1",
        name: "buffalo-app",
        repo: "me/app",
        domains: ["app.example.com"],
      },
      {
        id: "prj_2",
        name: "marketing",
        repo: null,
        domains: ["www.shop.example"],
      },
    ]);
    const mine = [
      { id: "me/app", liveUrl: null },
      { id: "link/shop", liveUrl: "https://www.shop.example/pricing" },
      { id: "me/other", liveUrl: "https://elsewhere.dev" },
    ];
    expect(suggestProject(remote[0]!, mine)).toBe("me/app");
    expect(suggestProject(remote[1]!, mine)).toBe("link/shop");
    expect(suggestProject(remote[1]!, [mine[2]!])).toBeNull();
  });

  it("verifies a token without keeping anything", async () => {
    const { fetchImpl } = routed({ "/v9/projects": vercelProjects });
    await expect(
      verifyVercel(TOKEN, undefined, fetchImpl),
    ).resolves.toBeUndefined();
    const refused = routed({
      "/v9/projects": new Response("{}", { status: 401 }),
    });
    await expect(
      verifyVercel(TOKEN, undefined, refused.fetchImpl),
    ).rejects.toThrow("didn't accept that token");
  });
});
