"use client";

import { m } from "framer-motion";

import { staggerContainer } from "@/lib/animations";
import type { GitHubStats } from "@/types/accelerator";

interface GitHubOverviewProps {
  stats: GitHubStats;
  username: string;
}

export function GitHubOverview({ stats, username }: GitHubOverviewProps) {
  // 52-week contribution heatmap
  const maxCommits = Math.max(...stats.commitActivity, 1);

  function getHeatColor(count: number): string {
    if (count === 0) {
      return "bg-muted-foreground/10";
    }
    const ratio = count / maxCommits;
    if (ratio < 0.25) {
      return "bg-emerald-500/30";
    }
    if (ratio < 0.5) {
      return "bg-emerald-500/50";
    }
    if (ratio < 0.75) {
      return "bg-emerald-500/70";
    }
    return "bg-emerald-500";
  }

  // Top languages by bytes
  const totalBytes = Object.values(stats.languages).reduce((a, b) => a + b, 0);
  const topLangs = Object.entries(stats.languages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const langColors: Record<string, string> = {
    TypeScript: "bg-blue-500",
    JavaScript: "bg-yellow-500",
    Python: "bg-green-500",
    Go: "bg-cyan-500",
    Rust: "bg-orange-500",
    Java: "bg-red-500",
    Ruby: "bg-rose-500",
    CSS: "bg-purple-500",
    HTML: "bg-amber-500",
    Shell: "bg-lime-500",
  };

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

      {/* 52-week heatmap */}
      <div>
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
          Contributions · 52 weeks
        </p>
        <m.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex items-end gap-[2px]"
        >
          {stats.commitActivity.map((count, i) => (
            <m.div
              key={i}
              variants={{
                initial: { opacity: 0, scaleY: 0 },
                animate: { opacity: 1, scaleY: 1 },
              }}
              transition={{ duration: 0.1, delay: i * 0.01 }}
              className={`flex-1 rounded-sm ${getHeatColor(count)}`}
              style={{ height: `${Math.max(4, (count / maxCommits) * 32)}px` }}
              title={`Week ${i + 1}: ${count} commits`}
            />
          ))}
        </m.div>
      </div>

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
                className={`${langColors[lang] ?? "bg-muted-foreground/40"}`}
                style={{ width: `${(bytes / totalBytes) * 100}%` }}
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
                  className={`inline-block h-2 w-2 rounded-full ${langColors[lang] ?? "bg-muted-foreground/40"}`}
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
                <span className="text-[10px] text-muted-foreground/50 font-mono shrink-0">
                  {commit.sha.slice(0, 7)}
                </span>
                <p className="text-xs text-foreground truncate flex-1">
                  {commit.message}
                </p>
                <span className="text-[10px] text-muted-foreground/40 shrink-0">
                  {commit.repo}
                </span>
              </div>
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
