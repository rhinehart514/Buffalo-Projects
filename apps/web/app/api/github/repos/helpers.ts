import type { GitHubRepoApi, GitHubRepoSummary } from "./types";

export function normalizeRepoUrl(url: string): string {
  return url.replace(/\/$/, "").toLowerCase();
}

export function summarizeGitHubRepos(
  repos: GitHubRepoApi[],
  importedUrls: ReadonlySet<string>,
): GitHubRepoSummary[] {
  return repos.map((repo) => ({
    id: repo.id,
    name: repo.name,
    full_name: repo.full_name,
    description: repo.description,
    html_url: repo.html_url,
    default_branch: repo.default_branch,
    language: repo.language,
    private: repo.private,
    pushed_at: repo.pushed_at,
    topics: repo.topics ?? [],
    alreadyImported: importedUrls.has(normalizeRepoUrl(repo.html_url)),
  }));
}
