"use client";

import { m } from "framer-motion";

import { staggerContainer, staggerItem } from "@/lib/animations";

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
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) {
    return "today";
  }
  if (diffDays === 1) {
    return "yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  if (diffDays < 30) {
    return `${Math.floor(diffDays / 7)}w ago`;
  }
  if (diffDays < 365) {
    return `${Math.floor(diffDays / 30)}mo ago`;
  }
  return `${Math.floor(diffDays / 365)}y ago`;
}

interface Props {
  topRepos: Array<{
    name: string;
    url: string;
    stars: number;
    forks: number;
    language: string | null;
    description: string | null;
    updatedAt: string;
  }>;
}

export function TopRepos({ topRepos }: Props) {
  if (topRepos.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
        REPOSITORIES
      </p>
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 md:grid-cols-2 gap-3"
      >
        {topRepos.map((repo) => (
          <m.a
            key={repo.name}
            href={repo.url}
            target="_blank"
            rel="noopener noreferrer"
            variants={staggerItem}
            className="rounded-lg border border-glass-border bg-glass-fill p-4 space-y-2 hover:border-border-hover transition-colors no-underline block"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground truncate">
                {repo.name}
              </span>
              <span className="text-[10px] text-foreground/30 shrink-0 ml-2">
                {relativeTime(repo.updatedAt)}
              </span>
            </div>

            {repo.description && (
              <p className="text-xs text-foreground-secondary line-clamp-1">
                {repo.description}
              </p>
            )}

            <div className="flex items-center gap-3">
              {repo.language && (
                <span className="inline-flex items-center gap-1 text-[10px] text-foreground-secondary">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        LANGUAGE_COLORS[repo.language] ?? "#8b8b8b",
                    }}
                  />
                  {repo.language}
                </span>
              )}
              {repo.stars > 0 && (
                <span className="text-[10px] text-foreground-secondary">
                  {repo.stars} stars
                </span>
              )}
              {repo.forks > 0 && (
                <span className="text-[10px] text-foreground-secondary">
                  {repo.forks} forks
                </span>
              )}
            </div>
          </m.a>
        ))}
      </m.div>
    </div>
  );
}
