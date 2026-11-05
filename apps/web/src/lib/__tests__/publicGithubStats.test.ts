import { describe, expect, it } from "vitest";

import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import type { GitHubStats } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";

const stats: GitHubStats = {
  commitActivity: Array.from({ length: 52 }, () => 3),
  languages: {
    TypeScript: 1000,
    Python: 500,
  },
  totalStars: 15,
  totalForks: 7,
  repoCount: 2,
  syncedAt: "2026-05-12T12:00:00.000Z",
  topRepos: [
    {
      name: "public-repo",
      url: "https://github.com/jordan/public-repo",
      stars: 10,
      forks: 4,
      language: "TypeScript",
      description: "Visible work",
      updatedAt: "2026-05-12T12:00:00.000Z",
    },
    {
      name: "hidden-repo",
      url: "https://github.com/jordan/hidden-repo",
      stars: 5,
      forks: 3,
      language: "Python",
      description: "Hidden work",
      updatedAt: "2026-05-12T12:00:00.000Z",
    },
  ],
  recentCommits: [
    {
      repo: "public-repo",
      message: "Ship public proof",
      sha: "abc123",
      date: "2026-05-12T12:00:00.000Z",
    },
    {
      repo: "hidden-repo",
      message: "Ship hidden proof",
      sha: "def456",
      date: "2026-05-12T12:00:00.000Z",
    },
  ],
  releases: [
    {
      repo: "public-repo",
      tag: "v1",
      name: "Public release",
      date: "2026-05-12T12:00:00.000Z",
    },
    {
      repo: "hidden-repo",
      tag: "v2",
      name: "Hidden release",
      date: "2026-05-12T12:00:00.000Z",
    },
  ],
};

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Project",
    description: "Project",
    privacy: "public",
    githubRepoUrl: "https://github.com/jordan/public-repo",
    order: 0,
    createdAt: new Date("2026-05-12T12:00:00.000Z"),
    lastActiveAt: new Date("2026-05-12T12:00:00.000Z"),
    ...overrides,
  };
}

describe("filterGithubStatsToVisibleProjects", () => {
  it("keeps only repo activity attached to visible projects", () => {
    const filtered = filterGithubStatsToVisibleProjects(stats, [project()]);

    expect(filtered?.topRepos.map((repo) => repo.name)).toEqual([
      "public-repo",
    ]);
    expect(filtered?.recentCommits.map((commit) => commit.message)).toEqual([
      "Ship public proof",
    ]);
    expect(filtered?.releases.map((release) => release.name)).toEqual([
      "Public release",
    ]);
    expect(filtered?.languages).toEqual({ TypeScript: 1 });
    expect(filtered?.totalStars).toBe(10);
    expect(filtered?.totalForks).toBe(4);
    expect(filtered?.repoCount).toBe(1);
  });

  it("returns null when no visible project repo can be matched", () => {
    expect(filterGithubStatsToVisibleProjects(stats, [])).toBeNull();
    expect(
      filterGithubStatsToVisibleProjects(stats, [
        project({ githubRepoUrl: "https://github.com/jordan/other-repo" }),
      ]),
    ).toBeNull();
  });
});
