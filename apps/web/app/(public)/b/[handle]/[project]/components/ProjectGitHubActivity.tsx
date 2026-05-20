import { SectionHeader } from "./SectionHeader";
import { formatGitHubDate } from "./workEntryHelpers";

import type { Builder, GitHubStats } from "@/types/accelerator";

type GitHubItem =
  | ({ type: "release" } & GitHubStats["releases"][number])
  | ({ type: "commit" } & GitHubStats["recentCommits"][number]);

interface Props {
  builder: Builder;
  items: GitHubItem[];
}

export function ProjectGitHubActivity({ builder, items }: Props) {
  return (
    <div className="space-y-4">
      <SectionHeader
        label="GitHub activity"
        title="Implementation trail."
        detail="Recent commits and releases are filtered to this project's repository."
        count={`${items.length} event${items.length === 1 ? "" : "s"}`}
      />
      <div className="divide-y divide-glass-border overflow-hidden rounded-card border border-glass-border bg-background">
        {items.map((item) =>
          item.type === "release" ? (
            <div
              key={`${item.repo}-${item.tag}`}
              className="flex items-start gap-3 px-4 py-3.5"
            >
              <span className="mt-0.5 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[9px] font-mono text-primary">
                tag
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">
                  <span className="font-medium">{item.tag}</span>
                  {item.name && item.name !== item.tag ? (
                    <span className="text-pen-text-tertiary">
                      {" "}
                      / {item.name}
                    </span>
                  ) : null}
                </p>
                <p className="text-[10px] text-pen-text-tertiary">
                  {item.repo} / {formatGitHubDate(item.date)}
                </p>
              </div>
            </div>
          ) : (
            <div
              key={item.sha}
              className="flex items-start gap-3 px-4 py-3.5"
            >
              <span className="mt-0.5 text-[10px] text-foreground/30 font-mono shrink-0 w-5">
                C
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground-secondary">
                  {builder.githubUsername ? (
                    <a
                      href={`https://github.com/${builder.githubUsername}/${item.repo}/commit/${item.sha}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-foreground transition-colors no-underline"
                    >
                      {item.message}
                    </a>
                  ) : (
                    item.message
                  )}
                </p>
                <p className="text-[10px] text-pen-text-tertiary">
                  {item.repo} / {formatGitHubDate(item.date)}
                </p>
              </div>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export type { GitHubItem };
