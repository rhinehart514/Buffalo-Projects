"use client";

import { CardLink } from "@/components/ui-next";
import { LANGUAGE_COLORS, LANGUAGE_FALLBACK_COLOR } from "@/tokens/languages";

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
    <div className="flex flex-col gap-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
        REPOSITORIES
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {topRepos.map((repo) => (
          <CardLink
            key={repo.name}
            href={repo.url}
            target="_blank"
            rel="noopener noreferrer"
            padding="sm"
            className="flex flex-col gap-2"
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
                    className="inline-block size-2 rounded-full"
                    style={{
                      backgroundColor:
                        LANGUAGE_COLORS[repo.language] ??
                        LANGUAGE_FALLBACK_COLOR,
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
          </CardLink>
        ))}
      </div>
    </div>
  );
}
