import { SectionHeader } from "./SectionHeader";

import { Card, Dot } from "@/components/ui-next";
import type { WorkEntry } from "@/types/domain";

interface Props {
  entries: WorkEntry[];
}

function formatDateKey(dateKey: string): string {
  return new Date(dateKey + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function sourceLabel(source: WorkEntry["source"]): string {
  switch (source) {
    case "github_commit":
      return "GitHub commit";
    case "github_release":
      return "GitHub release";
    case "mcp":
      return "From AI assistant";
    case "cli":
      return "From terminal";
    case "agent":
      return "From AI assistant";
    default:
      return "Added by builder";
  }
}

/**
 * Project work log as a grouped activity feed — the same day-grouped, source-
 * summarized shape the public profile timeline uses, so velocity reads as a
 * cadence rather than a flat list of equal-weight cards. A day of commits
 * collapses into one card with a "3 commits to repo" summary; the eye scans by
 * when the work happened.
 */
export function ProjectWorkLog({ entries }: Props) {
  const groups = new Map<string, WorkEntry[]>();
  for (const entry of entries) {
    const existing = groups.get(entry.dateKey);
    if (existing) {
      existing.push(entry);
    } else {
      groups.set(entry.dateKey, [entry]);
    }
  }
  const sortedDates = [...groups.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        label="Work log"
        title="What shipped, newest first."
        count={`${entries.length} update${entries.length === 1 ? "" : "s"}`}
      />
      <div className="relative flex flex-col gap-3 pl-4 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-border sm:pl-5 sm:before:left-[9px]">
        {sortedDates.map((dateKey) => {
          const dayEntries = groups.get(dateKey)!;
          const commitCount = dayEntries.filter(
            (entry) => entry.source === "github_commit",
          ).length;
          const repoSet = new Set(
            dayEntries
              .filter((entry) => entry.githubData?.repoName)
              .map((entry) => entry.githubData!.repoName),
          );

          return (
            <Card
              key={dateKey}
              variant="panel"
              padding="sm"
              className="relative"
            >
              <Dot
                variant="primary"
                className="absolute -left-[21px] top-5 size-2.5 border border-border shadow-sm sm:-left-[25px]"
              />
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="eyebrow-strong">{formatDateKey(dateKey)}</p>
                {commitCount > 0 && (
                  <span className="text-[11px] text-foreground-tertiary">
                    {commitCount} commit{commitCount !== 1 ? "s" : ""}
                    {repoSet.size > 0 && ` to ${[...repoSet].join(", ")}`}
                  </span>
                )}
              </div>
              <div className="mt-3 divide-y divide-border">
                {dayEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <Dot className="mt-1.5 size-1.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm leading-snug text-foreground">
                        {entry.title}
                      </p>
                      <p className="mt-1 text-[11px] text-foreground-tertiary">
                        {sourceLabel(entry.source)}
                      </p>
                      {entry.annotation && (
                        <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                          {entry.annotation}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
