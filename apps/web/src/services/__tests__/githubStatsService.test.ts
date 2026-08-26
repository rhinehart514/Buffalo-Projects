// oxlint-disable anti-slop/no-module-mocking -- keep GitHub API tests deterministic at the Octokit boundary.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockOctokit, octokitConstructor } = vi.hoisted(() => {
  const mockOctokit = {
    repos: {
      listForAuthenticatedUser: vi.fn(),
      listLanguages: vi.fn(),
      listCommits: vi.fn(),
      listReleases: vi.fn(),
    },
    rateLimit: { get: vi.fn() },
    request: vi.fn(),
  };
  return { mockOctokit, octokitConstructor: vi.fn(() => mockOctokit) };
});

vi.mock("@octokit/rest", () => ({ Octokit: octokitConstructor }));

import { fetchGitHubStats } from "../githubStatsService";

function repo(index: number, variant?: "fork" | "archived") {
  return {
    name: `repo-${index}`,
    full_name: `octocat/repo-${index}`,
    html_url: `https://github.com/octocat/repo-${index}`,
    stargazers_count: index,
    forks_count: index + 1,
    language: index % 2 === 0 ? "TypeScript" : "JavaScript",
    description: `Description ${index}`,
    updated_at: `2026-08-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
    pushed_at: `2026-08-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
    fork: variant === "fork",
    archived: variant === "archived",
  };
}

describe("fetchGitHubStats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOctokit.repos.listForAuthenticatedUser.mockResolvedValue({ data: [] });
    mockOctokit.rateLimit.get.mockResolvedValue({
      data: { resources: { core: { remaining: 5_000 } } },
    });
    mockOctokit.request.mockResolvedValue({
      status: 200,
      data: [{ total: 2 }, { total: 1 }],
    });
    mockOctokit.repos.listLanguages.mockResolvedValue({
      data: { TypeScript: 100, JavaScript: 50 },
    });
    mockOctokit.repos.listCommits.mockResolvedValue({ data: [] });
    mockOctokit.repos.listReleases.mockResolvedValue({ data: [] });
  });

  it("authenticates the client and aggregates normalized repository activity", async () => {
    const rawRepos = [
      ...Array.from({ length: 11 }, (_, index) => repo(index + 1)),
      repo(99, "fork"),
      repo(100, "archived"),
    ];
    mockOctokit.repos.listForAuthenticatedUser.mockResolvedValue({
      data: rawRepos,
    });
    mockOctokit.repos.listCommits.mockImplementation(
      async ({ repo: name }) => ({
        data: [
          {
            sha: `${name}-sha`,
            commit: {
              message: `Commit for ${name}\nDetails omitted`,
              author: {
                date:
                  name === "repo-1"
                    ? "2026-08-10T00:00:00Z"
                    : "2026-08-09T00:00:00Z",
              },
              committer: null,
            },
          },
        ],
      }),
    );
    mockOctokit.repos.listReleases.mockImplementation(
      async ({ repo: name }) => ({
        data: [
          {
            tag_name: `v-${name}`,
            name: null,
            published_at: "2026-08-11T00:00:00Z",
            created_at: "2026-08-10T00:00:00Z",
          },
        ],
      }),
    );

    const stats = await fetchGitHubStats("github-token", "octocat");

    expect(octokitConstructor).toHaveBeenCalledWith({ auth: "github-token" });
    expect(mockOctokit.repos.listForAuthenticatedUser).toHaveBeenCalledWith({
      sort: "pushed",
      per_page: 30,
      type: "owner",
    });
    expect(stats).toMatchObject({
      totalStars: 55,
      totalForks: 65,
      repoCount: 11,
      languages: { TypeScript: 1_000, JavaScript: 500 },
    });
    expect(stats.commitActivity.slice(0, 3)).toEqual([20, 10, 0]);
    expect(stats.topRepos).toHaveLength(6);
    expect(stats.topRepos[0]).toEqual({
      name: "repo-1",
      url: "https://github.com/octocat/repo-1",
      stars: 1,
      forks: 2,
      language: "JavaScript",
      description: "Description 1",
      updatedAt: "2026-08-02T00:00:00Z",
    });
    expect(stats.recentCommits[0]).toMatchObject({
      message: "Commit for repo-1",
      sha: "repo-1-sha",
      repo: "repo-1",
    });
    expect(stats.releases[0]).toMatchObject({
      tag: "v-repo-1",
      name: "v-repo-1",
      repo: "repo-1",
    });
    expect(mockOctokit.request).toHaveBeenCalledWith(
      "GET /repos/{owner}/{repo}/stats/commit_activity",
      { owner: "octocat", repo: "repo-1" },
    );
  });

  it("fails closed when the GitHub core rate limit is nearly exhausted", async () => {
    mockOctokit.repos.listForAuthenticatedUser.mockResolvedValue({
      data: [repo(1)],
    });
    mockOctokit.rateLimit.get.mockResolvedValue({
      data: { resources: { core: { remaining: 99 } } },
    });

    await expect(fetchGitHubStats("github-token", "octocat")).rejects.toThrow(
      "GitHub rate limit too low",
    );
    expect(mockOctokit.request).not.toHaveBeenCalled();
    expect(mockOctokit.repos.listLanguages).not.toHaveBeenCalled();
    expect(mockOctokit.repos.listCommits).not.toHaveBeenCalled();
  });

  it("keeps partial stats when repository detail endpoints fail", async () => {
    mockOctokit.repos.listForAuthenticatedUser.mockResolvedValue({
      data: [repo(1)],
    });
    mockOctokit.request.mockRejectedValue(new Error("activity unavailable"));
    mockOctokit.repos.listLanguages.mockRejectedValue(new Error("forbidden"));
    mockOctokit.repos.listCommits.mockRejectedValue(new Error("forbidden"));
    mockOctokit.repos.listReleases.mockRejectedValue(new Error("forbidden"));

    await expect(
      fetchGitHubStats("github-token", "octocat"),
    ).resolves.toMatchObject({
      totalStars: 1,
      totalForks: 2,
      repoCount: 1,
      commitActivity: Array(52).fill(0),
      languages: {},
      recentCommits: [],
      releases: [],
    });
  });
});
