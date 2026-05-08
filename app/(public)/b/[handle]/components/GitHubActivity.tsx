"use client";

import { m, useInView } from "framer-motion";
import { useRef } from "react";

import { butterTransition } from "@/lib/animations";
import type { GitHubStats } from "@/types/accelerator";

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

interface Props {
  recentCommits: GitHubStats["recentCommits"];
  releases: GitHubStats["releases"];
  githubUsername?: string;
}

type ActivityItem =
  | {
      type: "commit";
      message: string;
      repo: string;
      date: string;
      sha: string;
    }
  | {
      type: "release";
      tag: string;
      name: string;
      repo: string;
      date: string;
    };

export function GitHubActivity({
  recentCommits,
  releases,
  githubUsername,
}: Props) {
  // Merge and sort by date, take 8
  const items: ActivityItem[] = [
    ...recentCommits.map((c) => ({ type: "commit" as const, ...c })),
    ...releases.map((r) => ({ type: "release" as const, ...r })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);
  const repoCount = new Set(items.map((item) => item.repo)).size;
  const latest = items[0];

  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });

  if (items.length === 0) {
    return null;
  }

  return (
    <m.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      transition={butterTransition}
      className="space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
            GitHub summary
          </p>
          <h2 className="mt-2 text-[22px] font-semibold text-foreground">
            Source signals reviewers can follow.
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <SummaryPill value={recentCommits.length} label="commits" />
          <SummaryPill value={releases.length} label="releases" />
          <SummaryPill value={repoCount} label="repos" />
        </div>
      </div>

      {latest ? (
        <div className="rounded-[20px] border border-glass-border bg-glass-fill-elevated px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
            Latest
          </p>
          <p className="mt-1 truncate text-[13px] text-foreground">
            {latest.type === "commit"
              ? latest.message
              : latest.name || latest.tag}
          </p>
          <p className="mt-1 text-[11px] text-foreground-tertiary">
            {latest.repo} · {relativeTime(latest.date)}
          </p>
        </div>
      ) : null}

      <div className="divide-y divide-glass-border overflow-hidden rounded-[20px] border border-glass-border bg-glass-fill">
        {items.map((item, i) => (
          <div key={i} className="px-4 py-3 flex items-start gap-3">
            {item.type === "release" ? (
              <span className="mt-0.5 shrink-0 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[9px] font-mono text-primary">
                tag
              </span>
            ) : (
              <span className="mt-0.5 text-[10px] text-foreground/30 font-mono shrink-0 w-5">
                C
              </span>
            )}
            <div className="min-w-0 flex-1">
              {item.type === "commit" ? (
                <p className="text-sm text-foreground/70 truncate">
                  {githubUsername ? (
                    <a
                      href={`https://github.com/${githubUsername}/${item.repo}/commit/${item.sha}`}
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
              ) : (
                <p className="text-sm text-foreground/70 truncate">
                  <span className="font-medium">{item.tag}</span>
                  {item.name && item.name !== item.tag && (
                    <span className="text-foreground/40">
                      {" "}
                      &mdash; {item.name}
                    </span>
                  )}
                </p>
              )}
              <p className="text-[10px] text-foreground/30">
                {item.repo} · {relativeTime(item.date)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </m.div>
  );
}

function SummaryPill({ value, label }: { value: number; label: string }) {
  return (
    <span className="rounded-full border border-glass-border bg-glass-fill px-3 py-1 text-[12px] text-foreground-secondary">
      <span className="font-semibold text-foreground">{value}</span> {label}
    </span>
  );
}
