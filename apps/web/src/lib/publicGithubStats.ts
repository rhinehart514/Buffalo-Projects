import type { GitHubStats } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";

type ProjectWithRepo = Pick<Project, "githubRepoUrl">;

function normalizeRepoName(value: string | null | undefined) {
  return (
    value
      ?.trim()
      .replace(/\.git$/, "")
      .toLowerCase() ?? null
  );
}

function repoNameFromUrl(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    return normalizeRepoName(parts[1]);
  } catch {
    const parts = value.split("/").filter(Boolean);
    return normalizeRepoName(parts[parts.length - 1]);
  }
}

function languageCounts(
  topRepos: GitHubStats["topRepos"],
): Record<string, number> {
  return topRepos.reduce<Record<string, number>>((counts, repo) => {
    if (repo.language) {
      counts[repo.language] = (counts[repo.language] ?? 0) + 1;
    }
    return counts;
  }, {});
}

function commitActivity(commits: GitHubStats["recentCommits"]) {
  const weeks = Array.from({ length: 52 }, () => 0);
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  commits.forEach((commit) => {
    const committedAt = new Date(commit.date).getTime();
    if (Number.isNaN(committedAt)) {
      return;
    }
    const weeksAgo = Math.floor((now - committedAt) / weekMs);
    if (weeksAgo >= 0 && weeksAgo < weeks.length) {
      const index = weeks.length - 1 - weeksAgo;
      weeks[index] = (weeks[index] ?? 0) + 1;
    }
  });

  return weeks;
}

export function filterGithubStatsToVisibleProjects(
  stats: GitHubStats | null | undefined,
  visibleProjects: ProjectWithRepo[],
): GitHubStats | null {
  if (!stats) {
    return null;
  }

  const visibleRepoNames = new Set(
    visibleProjects
      .map((project) => repoNameFromUrl(project.githubRepoUrl))
      .filter((repoName): repoName is string => Boolean(repoName)),
  );

  if (visibleRepoNames.size === 0) {
    return null;
  }

  const topRepos = stats.topRepos.filter((repo) => {
    const fromName = normalizeRepoName(repo.name);
    const fromUrl = repoNameFromUrl(repo.url);
    return (
      Boolean(fromName && visibleRepoNames.has(fromName)) ||
      Boolean(fromUrl && visibleRepoNames.has(fromUrl))
    );
  });
  const recentCommits = stats.recentCommits.filter((commit) => {
    const repoName = normalizeRepoName(commit.repo);
    return Boolean(repoName && visibleRepoNames.has(repoName));
  });
  const releases = stats.releases.filter((release) => {
    const repoName = normalizeRepoName(release.repo);
    return Boolean(repoName && visibleRepoNames.has(repoName));
  });

  if (
    topRepos.length === 0 &&
    recentCommits.length === 0 &&
    releases.length === 0
  ) {
    return null;
  }

  return {
    ...stats,
    commitActivity: commitActivity(recentCommits),
    languages: languageCounts(topRepos),
    totalStars: topRepos.reduce((sum, repo) => sum + repo.stars, 0),
    totalForks: topRepos.reduce((sum, repo) => sum + repo.forks, 0),
    repoCount: topRepos.length,
    topRepos,
    recentCommits,
    releases,
  };
}
