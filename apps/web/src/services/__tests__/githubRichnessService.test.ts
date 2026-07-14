import { describe, expect, it, vi } from "vitest";

import {
  fetchRecentIssues,
  fetchRecentPullRequests,
  issueSourceRef,
  mapIssueToEntry,
  mapPullRequestToEntry,
  matchProjectByRepo,
  prSourceRef,
  repoFullNameFromRepository,
  type RichIssue,
  type RichPullRequest,
} from "../githubRichnessService";

describe("matchProjectByRepo", () => {
  const projects = [
    { id: "p1", githubRepoUrl: "https://github.com/a/r" },
    { id: "p2", evidenceBindings: { githubRepo: "b/s" } },
  ] as never[];

  it("matches via githubRepoUrl regardless of form", () => {
    expect(matchProjectByRepo("a/r", projects)).toBe("p1");
    expect(matchProjectByRepo("https://github.com/a/r/", projects)).toBe("p1");
    expect(matchProjectByRepo("github.com/A/R", projects)).toBe("p1");
  });

  it("matches via evidenceBindings.githubRepo", () => {
    expect(matchProjectByRepo("b/s", projects)).toBe("p2");
    expect(matchProjectByRepo("https://github.com/b/s", projects)).toBe("p2");
  });

  it("returns undefined when nothing matches", () => {
    expect(matchProjectByRepo("x/y", projects)).toBeUndefined();
    expect(matchProjectByRepo("", projects)).toBeUndefined();
  });
});

describe("source refs", () => {
  it("are stable and case-insensitive on the repo", () => {
    expect(prSourceRef("A/R", 7)).toBe("pr:a/r#7");
    expect(issueSourceRef("A/R", 3)).toBe("issue:a/r#3");
  });
});

describe("mapPullRequestToEntry", () => {
  const pr: RichPullRequest = {
    number: 7,
    title: "Add OAuth login",
    repoFullName: "a/r",
    repoName: "r",
    repoUrl: "https://github.com/a/r",
    htmlUrl: "https://github.com/a/r/pull/7",
    mergedAt: "2026-04-10T00:00:00Z",
  };

  it("maps title verbatim and occurredAt = merged_at", () => {
    const mapped = mapPullRequestToEntry(pr, []);
    expect(mapped).not.toBeNull();
    expect(mapped!.sourceRef).toBe("pr:a/r#7");
    expect(mapped!.input.source).toBe("github_pr");
    expect(mapped!.input.title).toBe("Add OAuth login");
    expect(mapped!.input.visibility).toBe("private");
    expect((mapped!.input.occurredAt as Date).toISOString()).toBe(
      "2026-04-10T00:00:00.000Z",
    );
  });

  it("returns null when not merged (no mergedAt)", () => {
    expect(mapPullRequestToEntry({ ...pr, mergedAt: "" }, [])).toBeNull();
  });
});

describe("mapIssueToEntry", () => {
  const base: RichIssue = {
    number: 3,
    title: "Fix race condition",
    repoFullName: "a/r",
    repoName: "r",
    repoUrl: "https://github.com/a/r",
    htmlUrl: "https://github.com/a/r/issues/3",
    state: "closed",
    occurredAt: "2026-04-05T00:00:00Z",
  };

  it("maps a closed issue with the title preserved", () => {
    const mapped = mapIssueToEntry(base, []);
    expect(mapped!.input.source).toBe("github_issue");
    expect(mapped!.input.title).toContain("Fix race condition");
    expect((mapped!.input.occurredAt as Date).toISOString()).toBe(
      "2026-04-05T00:00:00.000Z",
    );
  });
});

describe("repoFullNameFromRepository", () => {
  it("prefers full_name", () => {
    expect(repoFullNameFromRepository({ full_name: "a/r" })).toBe("a/r");
  });
  it("falls back to html_url", () => {
    expect(
      repoFullNameFromRepository({ html_url: "https://github.com/a/r" }),
    ).toBe("a/r");
  });
  it("returns undefined for empty repo", () => {
    expect(repoFullNameFromRepository(undefined)).toBeUndefined();
  });
});

describe("fetchRecentPullRequests", () => {
  it("returns only merged PRs, with owner/repo parsed from repository_url", async () => {
    const octokit = {
      search: {
        issuesAndPullRequests: vi.fn(async () => ({
          data: {
            items: [
              {
                number: 1,
                title: "Merged one",
                html_url: "https://github.com/a/r/pull/1",
                repository_url: "https://api.github.com/repos/a/r",
                pull_request: { merged_at: "2026-04-01T00:00:00Z" },
              },
              {
                number: 2,
                title: "Open one",
                html_url: "https://github.com/a/r/pull/2",
                repository_url: "https://api.github.com/repos/a/r",
                pull_request: { merged_at: null },
              },
            ],
          },
        })),
      },
    } as never;

    const prs = await fetchRecentPullRequests("tok", "alice", { octokit });
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({
      number: 1,
      repoFullName: "a/r",
      repoName: "r",
      mergedAt: "2026-04-01T00:00:00Z",
    });
  });
});

describe("fetchRecentIssues", () => {
  it("returns issues with derived state/occurredAt and excludes PRs", async () => {
    const octokit = {
      search: {
        issuesAndPullRequests: vi.fn(async () => ({
          data: {
            items: [
              {
                number: 10,
                title: "Closed issue",
                html_url: "https://github.com/a/r/issues/10",
                repository_url: "https://api.github.com/repos/a/r",
                state: "closed",
                created_at: "2026-04-01T00:00:00Z",
                closed_at: "2026-04-03T00:00:00Z",
              },
              {
                number: 11,
                title: "Open issue",
                html_url: "https://github.com/a/r/issues/11",
                repository_url: "https://api.github.com/repos/a/r",
                state: "open",
                created_at: "2026-04-02T00:00:00Z",
              },
              {
                number: 12,
                title: "Actually a PR",
                html_url: "https://github.com/a/r/pull/12",
                repository_url: "https://api.github.com/repos/a/r",
                state: "open",
                created_at: "2026-04-02T00:00:00Z",
                pull_request: { url: "x" },
              },
            ],
          },
        })),
      },
    } as never;

    const issues = await fetchRecentIssues("tok", "alice", { octokit });
    expect(issues).toHaveLength(2);
    expect(issues[0]).toMatchObject({
      number: 10,
      state: "closed",
      occurredAt: "2026-04-03T00:00:00Z",
    });
    expect(issues[1]).toMatchObject({
      number: 11,
      state: "opened",
      occurredAt: "2026-04-02T00:00:00Z",
    });
  });
});
