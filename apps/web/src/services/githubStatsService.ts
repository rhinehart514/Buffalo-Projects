import { Octokit } from "@octokit/rest";

import type { GitHubStats } from "@/types/domain";

interface RepoInfo {
  name: string;
  full_name: string;
  html_url: string;
  stars: number;
  forks: number;
  language: string | null;
  description: string | null;
  updatedAt: string;
  fork: boolean;
  archived: boolean;
  pushed_at: string;
}

/**
 * Fetches comprehensive GitHub stats for a user using their access token.
 * Aggregates commit activity, languages, stars, forks, recent commits, and releases.
 */
export async function fetchGitHubStats(
  accessToken: string,
  username: string,
): Promise<GitHubStats> {
  const octokit = new Octokit({ auth: accessToken });

  // Fetch user's repos (top 30 by recent push, non-fork, non-archived)
  const { data: rawRepos } = await octokit.repos.listForAuthenticatedUser({
    sort: "pushed",
    per_page: 30,
    type: "owner",
  });

  // Check rate limit
  const { data: rateLimit } = await octokit.rateLimit.get();
  if (rateLimit.resources.core.remaining < 100) {
    throw new Error("GitHub rate limit too low, aborting stats fetch");
  }

  const repos: RepoInfo[] = rawRepos
    .filter((r) => !r.fork && !r.archived)
    .slice(0, 10)
    .map((r) => ({
      name: r.name,
      full_name: r.full_name,
      html_url: r.html_url,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language,
      description: r.description,
      updatedAt: r.updated_at ?? "",
      fork: r.fork,
      archived: r.archived,
      pushed_at: r.pushed_at || r.updated_at || "",
    }));

  // Aggregate totals
  let totalStars = 0;
  let totalForks = 0;
  for (const r of repos) {
    totalStars += r.stars;
    totalForks += r.forks;
  }

  // Fetch commit activity + languages in parallel with concurrency limit
  const commitActivity = new Array(52).fill(0) as number[];
  const languageBytes: Record<string, number> = {};

  // Process repos in batches of 3
  for (let i = 0; i < repos.length; i += 3) {
    const batch = repos.slice(i, i + 3);
    await Promise.all(
      batch.map(async (repo) => {
        const [owner, repoName] = repo.full_name.split("/") as [string, string];

        // Commit activity (52 weeks)
        try {
          const activity = await fetchCommitActivity(octokit, owner, repoName);
          if (activity) {
            for (let w = 0; w < 52 && w < activity.length; w++) {
              commitActivity[w] = (commitActivity[w] ?? 0) + (activity[w] ?? 0);
            }
          }
        } catch (_err) {
          // 404 or computing — skip
        }

        // Languages
        try {
          const { data: langs } = await octokit.repos.listLanguages({
            owner,
            repo: repoName,
          });
          for (const [lang, bytes] of Object.entries(langs)) {
            languageBytes[lang] = (languageBytes[lang] ?? 0) + bytes;
          }
        } catch (_err) {
          // skip
        }
      }),
    );
  }

  // Recent commits from top 3 repos
  const recentCommits: GitHubStats["recentCommits"] = [];
  const commitRepos = repos.slice(0, 3);
  await Promise.all(
    commitRepos.map(async (repo) => {
      const [owner, repoName] = repo.full_name.split("/") as [string, string];
      try {
        const { data: commits } = await octokit.repos.listCommits({
          owner,
          repo: repoName,
          per_page: 5,
          author: username,
        });
        for (const c of commits) {
          recentCommits.push({
            message: (c.commit.message || "").split("\n")[0]!.slice(0, 120),
            date: c.commit.author?.date || c.commit.committer?.date || "",
            repo: repo.name,
            // Keep the full provider identifier for deterministic ingestion;
            // WorkEntry presentation truncates it separately.
            sha: c.sha,
          });
        }
      } catch (_err) {
        // skip
      }
    }),
  );
  // Sort by date descending, take 20
  recentCommits.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
  recentCommits.splice(20);

  // Releases from top 5 repos
  const releases: GitHubStats["releases"] = [];
  const releaseRepos = repos.slice(0, 5);
  await Promise.all(
    releaseRepos.map(async (repo) => {
      const [owner, repoName] = repo.full_name.split("/") as [string, string];
      try {
        const { data: rels } = await octokit.repos.listReleases({
          owner,
          repo: repoName,
          per_page: 3,
        });
        for (const r of rels) {
          releases.push({
            tag: r.tag_name,
            name: r.name || r.tag_name,
            date: r.published_at || r.created_at,
            repo: repo.name,
          });
        }
      } catch (_err) {
        // skip
      }
    }),
  );
  releases.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
  releases.splice(10);

  return {
    commitActivity,
    languages: languageBytes,
    totalStars,
    totalForks,
    repoCount: rawRepos.filter((r) => !r.fork && !r.archived).length,
    topRepos: repos.slice(0, 6).map((r) => ({
      name: r.name,
      url: r.html_url,
      stars: r.stars,
      forks: r.forks,
      language: r.language,
      description: r.description,
      updatedAt: r.updatedAt,
    })),
    recentCommits,
    releases,
    syncedAt: new Date().toISOString(),
  };
}

/**
 * Fetches weekly commit activity for a repo.
 * Handles 202 "Computing" responses with retry.
 */
async function fetchCommitActivity(
  octokit: Octokit,
  owner: string,
  repo: string,
  retries = 3,
): Promise<number[] | null> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await octokit.request(
      "GET /repos/{owner}/{repo}/stats/commit_activity",
      { owner, repo },
    );

    if (response.status === 200 && Array.isArray(response.data)) {
      // Returns array of { total, week, days } objects — 52 entries
      return (response.data as Array<{ total: number }>).map((w) => w.total);
    }

    if (response.status === 202) {
      // GitHub is computing — wait and retry
      await new Promise((resolve) => setTimeout(resolve, 2000));
      continue;
    }

    return null;
  }

  return null;
}
