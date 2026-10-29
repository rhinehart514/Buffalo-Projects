import { describe, expect, it } from "vitest";

import {
  agentNameFromMessage,
  findingsFor,
  importGitHubProjects,
  inferStage,
} from "./github";

describe("agentNameFromMessage", () => {
  it("reads agent co-author trailers", () => {
    expect(
      agentNameFromMessage(
        "fix\n\nCo-Authored-By: Claude Opus <noreply@anthropic.com>",
      ),
    ).toBe("Claude");
    expect(agentNameFromMessage("feat\n\nco-authored-by: Codex <x>")).toBe(
      "Codex",
    );
    expect(agentNameFromMessage("feat: plain human commit")).toBeNull();
  });
});

describe("inferStage", () => {
  it("needs a live answer for Live and recent commits for Building", () => {
    expect(inferStage({ liveStatus: 200, commits30d: 0 })).toBe("live");
    expect(inferStage({ liveStatus: 404, commits30d: 3 })).toBe("building");
    expect(inferStage({ liveStatus: null, commits30d: 0 })).toBe("quiet");
  });
});

describe("importGitHubProjects", () => {
  it("turns one token into projects with URL, deploy health, agents and people", async () => {
    const now = new Date("2026-10-28T12:00:00Z");
    const routes = {
      "/user/repos": [
        {
          full_name: "me/app",
          name: "app",
          owner: { login: "me", type: "User" },
          private: true,
          fork: false,
          archived: false,
          description: null,
          homepage: "app.example.org",
          has_pages: false,
          topics: [],
          pushed_at: "2026-10-27T00:00:00Z",
        },
        {
          full_name: "me/old",
          name: "old",
          owner: { login: "me", type: "User" },
          private: false,
          fork: false,
          archived: false,
          description: "x",
          homepage: null,
          has_pages: false,
          pushed_at: "2025-01-01T00:00:00Z",
        },
      ],
      "/repos/me/app/languages": { TypeScript: 10 },
      "/repos/me/app/commits": [
        {
          commit: {
            message: "a\n\nCo-Authored-By: Claude <c>",
            author: { date: "2026-10-27T01:00:00Z" },
          },
          author: { login: "me", type: "User" },
        },
        {
          commit: { message: "b", author: { date: "2026-10-20T01:00:00Z" } },
          author: { login: "pal", type: "User" },
        },
        {
          commit: { message: "c", author: { date: "2026-10-20T02:00:00Z" } },
          author: { login: "dependabot[bot]", type: "Bot" },
        },
      ],
      "/repos/me/app/deployments": [
        {
          id: 7,
          environment: "Production",
          created_at: "2026-10-27T00:00:00Z",
        },
      ],
      "/repos/me/app/deployments/7/statuses": [{ state: "failure" }],
    };
    const fetchImpl = (async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.host === "app.example.org") {
        return new Response(
          '<link rel="icon" href="/icon.png" sizes="64x64">',
          { status: 200 },
        );
      }
      const body = Object.entries(routes).find(
        ([route]) => route === url.pathname,
      )?.[1];
      const page = url.searchParams.get("page");
      if (body === undefined || (page && page !== "1")) {
        return new Response("[]", { status: page ? 200 : 404 });
      }
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;

    const [project, ...rest] = await importGitHubProjects({
      token: "t",
      fetchImpl,
      now,
    });
    expect(rest).toHaveLength(0);
    expect(project).toMatchObject({
      fullName: "me/app",
      liveUrl: "https://app.example.org",
      liveUrlSource: "homepage",
      liveStatus: 200,
      stage: "live",
      commits30d: 3,
      agentCommits30d: 1,
      activeDays30d: 2,
      people: ["me", "pal"],
      agents: ["Claude"],
      languages: ["TypeScript"],
      lastDeploy: {
        environment: "Production",
        state: "failure",
        at: "2026-10-27T00:00:00Z",
      },
      deployHistory: ["f"],
      iconUrl: "https://app.example.org/icon.png",
      lastCommit: { message: "a", author: "me" },
    });
    expect(project?.findings).toContain(
      "Last Production deploy failed (2026-10-27)",
    );
  });

  it("flags a dead live URL", () => {
    const findings = findingsFor({
      fullName: "o/r",
      name: "r",
      owner: "o",
      ownerIsOrg: true,
      private: true,
      description: "d",
      topics: [],
      languages: [],
      liveUrl: "https://x.vercel.app",
      liveUrlSource: "homepage",
      liveStatus: 404,
      lastDeploy: null,
      deployHistory: [],
      iconUrl: null,
      lastCommit: null,
      pushedAt: "",
      commits30d: 1,
      commitsCapped: false,
      agentCommits30d: 0,
      activeDays30d: 1,
      people: [],
      agents: [],
    });
    expect(findings).toEqual(["https://x.vercel.app returns 404"]);
  });
});
