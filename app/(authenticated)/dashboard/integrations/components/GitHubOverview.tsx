"use client";

import { CommitHeatmap } from "@/components/github/CommitHeatmap";
import type { GitHubStats } from "@/types/accelerator";

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Java: "#b07219",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
  SCSS: "#c6538c",
  Vue: "#41b883",
  Svelte: "#ff3e00",
};

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) {
    return "just now";
  }
  if (diffMins < 60) {
    return `${diffMins}m ago`;
  }
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  if (diffDays === 1) {
    return "yesterday";
  }
  if (diffDays < 30) {
    return `${diffDays}d ago`;
  }
  return `${Math.floor(diffDays / 30)}mo ago`;
}

interface GitHubOverviewProps {
  stats: GitHubStats;
  username: string;
}

export function GitHubOverview({ stats, username }: GitHubOverviewProps) {
  const totalCommits = stats.commitActivity.reduce((a, b) => a + b, 0);

  // Top languages by bytes
  const totalBytes = Object.values(stats.languages).reduce((a, b) => a + b, 0);
  const topLangs = Object.entries(stats.languages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          GitHub Activity
        </h3>
        <a
          href={`https://github.com/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          @{username} &rarr;
        </a>
      </div>

      {/* Total commits stat */}
      {totalCommits > 0 && (
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-foreground">
            {totalCommits.toLocaleString()}
          </span>
          <span className="text-xs text-muted-foreground">
            commits this year
          </span>
        </div>
      )}

      {/* 52-week heatmap — shared visx grid */}
      {stats.commitActivity.some((c) => c > 0) && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Contributions · 52 weeks
          </p>
          <CommitHeatmap commitActivity={stats.commitActivity} />
        </div>
      )}

      {/* Top languages */}
      {topLangs.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Languages
          </p>
          {/* Bar */}
          <div className="flex h-2 rounded-full overflow-hidden mb-2">
            {topLangs.map(([lang, bytes]) => (
              <div
                key={lang}
                style={{
                  width: `${(bytes / totalBytes) * 100}%`,
                  backgroundColor: LANGUAGE_COLORS[lang] ?? "#8b8b8b",
                }}
                aria-label={`${lang}: ${Math.round((bytes / totalBytes) * 100)}%`}
              />
            ))}
          </div>
          {/* Labels */}
          <div className="flex flex-wrap gap-3">
            {topLangs.map(([lang, bytes]) => (
              <span
                key={lang}
                className="flex items-center gap-1.5 text-[10px] text-muted-foreground"
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: LANGUAGE_COLORS[lang] ?? "#8b8b8b",
                  }}
                />
                {lang} · {Math.round((bytes / totalBytes) * 100)}%
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recent commits */}
      {stats.recentCommits.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Recent commits
          </p>
          <div className="space-y-1.5">
            {stats.recentCommits.slice(0, 5).map((commit) => (
              <div key={commit.sha} className="flex items-center gap-2">
                <a
                  href={`https://github.com/${username}/${commit.repo}/commit/${commit.sha}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-primary/50 hover:text-primary font-mono shrink-0 transition-colors no-underline"
                >
                  {commit.sha.slice(0, 7)}
                </a>
                <p className="text-xs text-foreground truncate flex-1">
                  {commit.message}
                </p>
                <span className="text-[10px] text-muted-foreground/40 shrink-0">
                  {relativeTime(commit.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Repos */}
      {stats.topRepos.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Top repos
          </p>
          <div className="space-y-1.5">
            {stats.topRepos.slice(0, 3).map((repo) => (
              <a
                key={repo.name}
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 group no-underline"
              >
                <span className="text-xs text-foreground group-hover:text-primary transition-colors truncate flex-1">
                  {repo.name}
                </span>
                {repo.language && (
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground/50 shrink-0">
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          LANGUAGE_COLORS[repo.language] ?? "#8b8b8b",
                      }}
                    />
                    {repo.language}
                  </span>
                )}
                {repo.stars > 0 && (
                  <span className="text-[10px] text-muted-foreground/40 shrink-0">
                    {repo.stars} stars
                  </span>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Summary row */}
      <div className="flex items-center gap-4 pt-2 border-t border-border/50">
        <span className="text-[10px] text-muted-foreground">
          {stats.repoCount} repos
        </span>
        <span className="text-[10px] text-muted-foreground">
          {stats.totalStars} stars
        </span>
        <span className="text-[10px] text-muted-foreground">
          {stats.totalForks} forks
        </span>
      </div>
    </div>
  );
}
