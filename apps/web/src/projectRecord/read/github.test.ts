import { describe, expect, it } from "vitest";

import {
  GitHubLimited,
  pictureFromReadme,
  pyprojectName,
  readGitHubProfile,
  readGitHubRepo,
  readGitHubRepos,
  repoFullName,
} from "./github";
import { fakeWeb, json, repoAnswer, status, text } from "./testWeb";

const now = new Date("2026-12-08T12:00:00.000Z");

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
      "https://api.github.com/repos/ana/live/commits?since=2026-11-08T12:00:00.000Z&per_page=100":
        json([
          {
            sha: "aaaaaaa1",
            html_url: "https://github.com/ana/live/commit/aaaaaaa1",
            commit: {
              message: "Add checkout\n\nlong body",
              author: { date: "2026-12-07T10:00:00Z" },
            },
          },
        ]),
      "https://api.github.com/repos/ana/live/releases/latest": json({
        tag_name: "v1.0.0",
        name: "First",
        published_at: "2026-12-05T00:00:00Z",
        html_url: "https://github.com/ana/live/releases/tag/v1.0.0",
      }),
      "https://api.github.com/repos/ana/live/deployments?per_page=20": json([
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
      },
    ]);
    expect(repo.release?.tag).toBe("v1.0.0");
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
      "https://api.github.com/repos/ana/live/commits?since=2026-11-08T12:00:00.000Z&per_page=100":
        status(429),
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
