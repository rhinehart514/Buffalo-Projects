"use client";

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconPencil,
  IconStar,
} from "@tabler/icons-react";
import Link from "next/link";

import type { Project, WorkEntry } from "@/types/accelerator";

function timeAgo(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  return `${Math.floor(seconds / 86400)}d ago`;
}

interface RecentActivityStripProps {
  workEntries: WorkEntry[];
  projects?: Project[];
}

export function RecentActivityStrip({
  workEntries,
  projects = [],
}: RecentActivityStripProps) {
  const recent = workEntries.slice(0, 3);
  const projectMap = new Map(projects.map((p) => [p.id, p.title]));

  if (recent.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-xs text-muted-foreground">No recent activity yet.</p>
        <Link
          href="/dashboard/log"
          className="text-xs text-primary hover:text-primary/80 transition-colors no-underline mt-1 inline-block"
        >
          Log your first entry &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 h-full">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Recent Activity
        </p>
        <Link
          href="/dashboard/log"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          View all &rarr;
        </Link>
      </div>
      <div className="space-y-2">
        {recent.map((entry) => (
          <div key={entry.id} className="flex items-center gap-2.5">
            {entry.source === "manual" ? (
              <IconPencil
                size={13}
                className="text-muted-foreground shrink-0"
              />
            ) : entry.source === "gbp_review" ||
              entry.source === "gbp_milestone" ? (
              <IconStar size={13} className="text-muted-foreground shrink-0" />
            ) : entry.source === "linkedin_import" ||
              entry.source === "linkedin_post" ? (
              <IconBrandLinkedin
                size={13}
                className="text-muted-foreground shrink-0"
              />
            ) : (
              <IconBrandGithub
                size={13}
                className="text-muted-foreground shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-foreground truncate">{entry.title}</p>
              {entry.projectId && projectMap.get(entry.projectId) && (
                <span className="text-[9px] text-muted-foreground/60">
                  {projectMap.get(entry.projectId)}
                </span>
              )}
            </div>
            <span className="text-[10px] text-muted-foreground/60 shrink-0">
              {timeAgo(entry.occurredAt)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
