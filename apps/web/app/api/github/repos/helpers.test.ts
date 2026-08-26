import { describe, expect, it } from "vitest";

import { normalizeRepoUrl, summarizeGitHubRepos } from "./helpers";

describe("GitHub repository summaries", () => {
  it("normalizes repository URLs for import matching", () => {
    expect(normalizeRepoUrl("HTTPS://GitHub.com/Jacob/Example/")).toBe(
      "https://github.com/jacob/example",
    );
  });

  it("marks imported repositories and supplies missing topics", () => {
    const repos = summarizeGitHubRepos(
      [
        {
          id: 1,
          name: "example",
          full_name: "Jacob/example",
          description: null,
          html_url: "https://github.com/Jacob/example",
          default_branch: "main",
          language: "TypeScript",
          private: true,
          pushed_at: "2026-08-25T12:00:00Z",
        },
      ],
      new Set(["https://github.com/jacob/example"]),
    );

    expect(repos[0]).toMatchObject({
      full_name: "Jacob/example",
      topics: [],
      alreadyImported: true,
    });
  });
});
