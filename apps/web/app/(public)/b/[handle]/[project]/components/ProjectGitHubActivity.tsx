import { SectionHeader } from "./SectionHeader";
import { formatGitHubDate } from "./workEntryHelpers";

import { Badge, Card, CardDescription, CardMeta } from "@/components/ui-next";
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
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="GitHub activity"
        title="Implementation trail."
        detail="Recent commits and releases are filtered to this project's repository."
        count={`${items.length} event${items.length === 1 ? "" : "s"}`}
      />
      <Card padding="none">
        <div className="divide-y divide-border">
          {items.map((item) =>
            item.type === "release" ? (
              <div
                key={`${item.repo}-${item.tag}`}
                className="flex items-start gap-3 px-4 py-3.5"
              >
                <Badge
                  variant="secondary"
                  appearance="light"
                  size="xs"
                  className="mt-0.5 shrink-0"
                >
                  tag
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">
                    <span className="font-medium">{item.tag}</span>
                    {item.name && item.name !== item.tag ? (
                      <span className="text-foreground-tertiary">
                        {" "}
                        / {item.name}
                      </span>
                    ) : null}
                  </p>
                  <CardDescription className="text-[10px] leading-5">
                    {item.repo} / {formatGitHubDate(item.date)}
                  </CardDescription>
                </div>
              </div>
            ) : (
              <div
                key={item.sha}
                className="flex items-start gap-3 px-4 py-3.5"
              >
                <CardMeta className="mt-0.5 w-5 shrink-0 text-[10px] text-foreground-tertiary">
                  C
                </CardMeta>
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
                  <CardDescription className="text-[10px] leading-5">
                    {item.repo} / {formatGitHubDate(item.date)}
                  </CardDescription>
                </div>
              </div>
            ),
          )}
        </div>
      </Card>
    </div>
  );
}

export type { GitHubItem };
