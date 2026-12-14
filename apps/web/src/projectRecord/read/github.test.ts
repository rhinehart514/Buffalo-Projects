import { describe, expect, it } from "vitest";

import {
  commitAgents,
  GitHubLimited,
  isProductionDeployment,
  pictureFromReadme,
  pyprojectName,
  readGitHubProfile,
  readGitHubRepo,
  readGitHubRepos,
  repoFullName,
} from "./github";
import { fakeWeb, json, repoAnswer, status, text } from "./testWeb";

const now = new Date("2026-12-08T12:00:00.000Z");
/** Twelve weeks before now: where a repository read starts. */
const history = "2026-09-15T12:00:00.000Z";
const commitsUrl = (repo: string, page = 1, since = history) =>
  `https://api.github.com/repos/ana/${repo}/commits?since=${since}&per_page=100${page > 1 ? `&page=${page}` : ""}`;

describe("reading a GitHub profile", () => {
  it("keeps what the profile says and never sends a token that isn't set", async () => {
    const web = fakeWeb({
      "https://api.github.com/users/ana": json({
        login: "ana",
        name: "Ana Ruiz",
        avatar_url: "https://avatars.githubusercontent.com/u/1",
        bio: "Makes tools",
        blog: "ana.dev",
        company: "@acme",
        location: "Buffalo, NY",
        html_url: "https://github.com/ana",
      }),
    });
    const profile = await readGitHubProfile("ana", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(profile).toMatchObject({
      login: "ana",
      name: "Ana Ruiz",
      site: "https://ana.dev/",
      company: "@acme",
      location: "Buffalo, NY",
      url: "https://github.com/ana",
    });
    expect(web.calls[0]!.headers["authorization"]).toBeUndefined();

    await readGitHubProfile("ana", { fetcher: web.fetch, token: "t0k", now });
    expect(web.calls[1]!.headers["authorization"]).toBe("Bearer t0k");
  });

  it("says GitHub is limiting instead of pretending the person is empty", async () => {
    const web = fakeWeb({ "https://api.github.com/users/ana": status(403) });
    await expect(
      readGitHubProfile("ana", { fetcher: web.fetch, token: null, now }),
    ).rejects.toBeInstanceOf(GitHubLimited);
  });
});

describe("reading a person's repositories", () => {
  it("offers only their own, active, non-fork, non-archived repositories", async () => {
    const web = fakeWeb({
      "https://api.github.com/users/ana/repos?type=owner&sort=pushed&per_page=100&page=1":
        json([
          repoAnswer("ana/live", { pushed_at: "2026-12-01T00:00:00Z" }),
          repoAnswer("ana/fork", { fork: true }),
          repoAnswer("ana/old", { archived: true }),
          repoAnswer("ana/stale", { pushed_at: "2025-01-01T00:00:00Z" }),
          { not: "a repo" },
        ]),
    });
    const repos = await readGitHubRepos("ana", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repos.map((r) => r.fullName)).toEqual(["ana/live"]);
    expect(repos[0]).toMatchObject({
      language: "TypeScript",
      license: "MIT",
      stars: 4,
      topics: ["buffalo"],
      homepage: "https://live.example.com/",
    });
  });
});

describe("reading one repository in full", () => {
  it("reads commits, the release, deploys, a contributor count, the package and a picture", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/live": json(repoAnswer("ana/live")),
      [commitsUrl("live")]: json([
        {
          sha: "aaaaaaa1",
          html_url: "https://github.com/ana/live/commit/aaaaaaa1",
          commit: {
            message: "Add checkout\n\nlong body",
            author: { date: "2026-12-07T10:00:00Z" },
          },
        },
      ]),
      "https://api.github.com/repos/ana/live/releases?per_page=100": json([
        {
          tag_name: "v1.1.0-rc",
          prerelease: true,
          published_at: "2026-12-07T00:00:00Z",
          html_url: "https://github.com/ana/live/releases/tag/v1.1.0-rc",
        },
        {
          tag_name: "v1.0.0",
          name: "First",
          published_at: "2026-12-05T00:00:00Z",
          html_url: "https://github.com/ana/live/releases/tag/v1.0.0",
        },
        {
          tag_name: "v0.9.0",
          published_at: "2026-10-01T00:00:00Z",
          html_url: "https://github.com/ana/live/releases/tag/v0.9.0",
        },
      ]),
      "https://api.github.com/repos/ana/live/deployments?per_page=100": json([
        {
          id: 78,
          environment: "Preview – live",
          production_environment: false,
          created_at: "2026-12-06T01:00:00Z",
        },
        {
          id: 77,
          environment: "production",
          created_at: "2026-12-06T00:00:00Z",
        },
        { id: 1, environment: "old", created_at: "2026-01-01T00:00:00Z" },
      ]),
      "https://api.github.com/repos/ana/live/contributors?per_page=1&anon=1":
        json([{}], {
          Link: '<https://api.github.com/repositories/1/contributors?per_page=1&anon=1&page=2>; rel="next", <https://api.github.com/repositories/1/contributors?per_page=1&anon=1&page=7>; rel="last"',
        }),
      "https://api.github.com/repos/ana/live/contents/package.json": text(
        JSON.stringify({ name: "live-kit" }),
      ),
      "https://registry.npmjs.org/live-kit": json({
        "dist-tags": { latest: "1.2.0" },
        repository: { url: "git+https://github.com/ana/live.git" },
        time: { "1.2.0": "2026-12-04T00:00:00Z" },
      }),
      "https://live.example.com/": text(
        '<html><head><meta property="og:image" content="/card.png"></head></html>',
        "text/html",
      ),
    });
    const repo = await readGitHubRepo("https://github.com/ana/live", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.commits).toEqual([
      {
        sha: "aaaaaaa1",
        message: "Add checkout",
        at: "2026-12-07T10:00:00.000Z",
        url: "https://github.com/ana/live/commit/aaaaaaa1",
        agents: [],
      },
    ]);
    expect(repo.since).toBe(history);
    expect(repo.release?.tag).toBe("v1.0.0");
    expect(repo.releases.map((r) => r.tag)).toEqual(["v1.0.0", "v0.9.0"]);
    // A preview never went live; only production counts.
    expect(repo.deployments.map((d) => d.id)).toEqual(["77"]);
    expect(repo.contributors).toBe(7);
    expect(repo.packages).toEqual([
      {
        registry: "npm",
        name: "live-kit",
        url: "https://www.npmjs.com/package/live-kit",
        version: "1.2.0",
        at: "2026-12-04T00:00:00.000Z",
      },
    ]);
    expect(repo.picture).toEqual({
      url: "https://live.example.com/card.png",
      source: "https://live.example.com/",
    });
    expect(repo.limited).toBe(false);
  });

  it("never claims a registry package that doesn't name this repository", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/live": json(
        repoAnswer("ana/live", { homepage: null }),
      ),
      "https://api.github.com/repos/ana/live/contents/package.json": text(
        JSON.stringify({ name: "utils" }),
      ),
      "https://registry.npmjs.org/utils": json({
        "dist-tags": { latest: "9.0.0" },
        repository: "https://github.com/someone/else",
      }),
    });
    const repo = await readGitHubRepo("ana/live", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.packages).toEqual([]);
  });

  it("stops at the first 403 and returns what it had", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/live": json(repoAnswer("ana/live")),
      [commitsUrl("live")]: status(429),
    });
    const repo = await readGitHubRepo("ana/live", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.limited).toBe(true);
    expect(repo.commits).toBeNull();
    // Nothing else was asked of GitHub once it said stop.
    expect(
      web.calls.filter((c) => c.url.startsWith("https://api.github.com")),
    ).toHaveLength(2);
  });
});

describe("reading twelve weeks of history", () => {
  const commitAt = (sha: string, at: string, message = `Work ${sha}`) => ({
    sha,
    html_url: `https://github.com/ana/busy/commit/${sha}`,
    commit: { message, author: { date: at } },
  });
  const page = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) =>
      commitAt(
        `c${String(from + i).padStart(7, "0")}`,
        new Date(now.getTime() - (from + i) * 1_800_000).toISOString(),
      ),
    );

  it("pages back to twelve weeks, one page past another, and drops a commit repeated at a page's edge", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/busy": json(repoAnswer("ana/busy")),
      [commitsUrl("busy")]: json(page(0, 100)),
      [commitsUrl("busy", 2)]: json([...page(99, 1), ...page(100, 99)]),
      [commitsUrl("busy", 3)]: json(page(199, 30)),
    });
    const repo = await readGitHubRepo("ana/busy", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.commits).toHaveLength(229);
    expect(new Set(repo.commits?.map((c) => c.sha)).size).toBe(229);
    expect(repo.commitsCapped).toBe(false);
    expect(
      web.calls.filter((c) => c.url.includes("/commits?")).map((c) => c.url),
    ).toEqual([
      commitsUrl("busy"),
      commitsUrl("busy", 2),
      commitsUrl("busy", 3),
    ]);
  });

  it("stops at 25 pages and says it was capped", async () => {
    const routes: Parameters<typeof fakeWeb>[0] = {
      "https://api.github.com/repos/ana/busy": json(repoAnswer("ana/busy")),
    };
    for (let p = 1; p <= 26; p += 1) {
      routes[commitsUrl("busy", p)] = json(page((p - 1) * 100, 100));
    }
    const web = fakeWeb(routes);
    const repo = await readGitHubRepo("ana/busy", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.commits).toHaveLength(2500);
    expect(repo.commitsCapped).toBe(true);
    expect(web.calls.some((c) => c.url === commitsUrl("busy", 26))).toBe(false);
  });

  it("keeps the pages it had when GitHub says stop partway", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/busy": json(repoAnswer("ana/busy")),
      [commitsUrl("busy")]: json(page(0, 100)),
      [commitsUrl("busy", 2)]: status(403),
    });
    const repo = await readGitHubRepo("ana/busy", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.commits).toHaveLength(100);
    expect(repo.limited).toBe(true);
  });

  it("reads from where it is told, never further back than twelve weeks", async () => {
    const recent = "2026-11-01T12:00:00.000Z";
    const web = fakeWeb({
      "https://api.github.com/repos/ana/busy": json(repoAnswer("ana/busy")),
      [commitsUrl("busy", 1, recent)]: json(page(0, 3)),
      [commitsUrl("busy")]: json(page(0, 5)),
    });
    const told = await readGitHubRepo("ana/busy", {
      fetcher: web.fetch,
      token: null,
      now,
      since: new Date(recent),
    });
    expect(told.commits).toHaveLength(3);
    const tooFar = await readGitHubRepo("ana/busy", {
      fetcher: web.fetch,
      token: null,
      now,
      since: new Date("2025-01-01T00:00:00Z"),
    });
    expect(tooFar.since).toBe(history);
    expect(tooFar.commits).toHaveLength(5);
  });

  it("keeps which agents co-wrote a commit, and never who else did", async () => {
    const web = fakeWeb({
      "https://api.github.com/repos/ana/busy": json(repoAnswer("ana/busy")),
      [commitsUrl("busy")]: json([
        commitAt(
          "a0000001",
          "2026-12-07T10:00:00Z",
          "Fix checkout\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nCo-authored-by: Sam Doe <sam@example.com>",
        ),
        commitAt("a0000002", "2026-12-07T09:00:00Z", "Plain work"),
      ]),
    });
    const repo = await readGitHubRepo("ana/busy", {
      fetcher: web.fetch,
      token: null,
      now,
    });
    expect(repo.commits?.map((c) => c.agents)).toEqual([["Claude"], []]);
    expect(JSON.stringify(repo.commits)).not.toContain("Sam");
  });
});

describe("which commits an agent co-wrote", () => {
  it("matches agents on the Co-Authored-By trailer, in any case", () => {
    const trailer = (who: string) => `Work\n\nCo-Authored-By: ${who}`;
    expect(commitAgents(trailer("Claude <noreply@anthropic.com>"))).toEqual([
      "Claude",
    ]);
    expect(commitAgents(trailer("Claude Sonnet 4.5 <x@example.com>"))).toEqual([
      "Claude",
    ]);
    expect(
      commitAgents(
        "Work\n\nco-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>",
      ),
    ).toEqual(["Copilot"]);
    expect(
      commitAgents(
        "Work\n\nCO-AUTHORED-BY: Cursor Agent <cursoragent@cursor.com>",
      ),
    ).toEqual(["Cursor"]);
    expect(commitAgents(trailer("Codex <noreply@openai.com>"))).toEqual([
      "Codex",
    ]);
    expect(
      commitAgents(trailer("gemini-code-assist[bot] <x@google.com>")),
    ).toEqual(["Gemini"]);
    expect(
      commitAgents(
        trailer(
          "devin-ai-integration[bot] <158243242+devin-ai-integration[bot]@users.noreply.github.com>",
        ),
      ),
    ).toEqual(["Devin"]);
    expect(
      commitAgents(
        `${trailer("Claude <noreply@anthropic.com>")}\nCo-Authored-By: Codex <codex@openai.com>`,
      ),
    ).toEqual(["Claude", "Codex"]);
  });

  it("never counts a person, or an agent named outside a trailer", () => {
    expect(commitAgents("Ask Claude to review this later")).toEqual([]);
    expect(
      commitAgents("Work\n\nCo-Authored-By: Claude Monet <claude@example.com>"),
    ).toEqual([]);
    expect(
      commitAgents("Work\n\nCo-Authored-By: Devin Park <devin@example.com>"),
    ).toEqual([]);
    expect(
      commitAgents("Work\n\nCo-Authored-By: Jules Verne <jules@example.com>"),
    ).toEqual([]);
    expect(
      commitAgents("Work\n\nSigned-off-by: Copilot <copilot@github.com>"),
    ).toEqual([]);
  });
});

describe("which deployments went live", () => {
  it("counts production and never a preview", () => {
    expect(isProductionDeployment("production")).toBe(true);
    expect(isProductionDeployment("Production – live")).toBe(true);
    expect(isProductionDeployment("github-pages")).toBe(true);
    expect(isProductionDeployment(null)).toBe(true);
    expect(isProductionDeployment("web", { production: true })).toBe(true);
    expect(isProductionDeployment("Preview – live")).toBe(false);
    expect(isProductionDeployment("staging")).toBe(false);
    expect(isProductionDeployment("deploy-preview-12")).toBe(false);
    expect(isProductionDeployment("production", { transient: true })).toBe(
      false,
    );
  });
});

describe("small readers", () => {
  it("reads repository names, pyproject names and README pictures", () => {
    expect(repoFullName("https://github.com/ana/live.git")).toBe("ana/live");
    expect(repoFullName("ana/live")).toBe("ana/live");
    expect(repoFullName("https://example.com/x")).toBeNull();
    expect(
      pyprojectName('[build-system]\nx = 1\n[project]\nname = "kit"\n'),
    ).toBe("kit");
    expect(
      pictureFromReadme(
        "![ci](https://img.shields.io/badge/x.svg) ![shot](docs/shot.png)",
        "https://raw.githubusercontent.com/ana/live/HEAD/",
      ),
    ).toBe("https://raw.githubusercontent.com/ana/live/HEAD/docs/shot.png");
  });
});
