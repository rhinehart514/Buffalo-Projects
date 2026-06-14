"use client";

/**
 * AllActivityDrawer — the secondary "all activity" global view.
 *
 * The work-log stream used to be the home of `/app`. Under the project-centric
 * record it becomes this: a quiet TEXT LINK that opens a Drawer of the full
 * reverse-chron timeline, NOT a top-level tab. Work belongs to the project you
 * built; this is the cross-project timeline as an option, not the front door.
 */

import { Bot, Github, PenLine, Terminal } from "lucide-react";

import type { LogActorKind, LogEntry } from "../lib/workLog";

import { Drawer } from "@/components/ui-next";

function formatDate(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function actorIcon(kind: LogActorKind) {
  switch (kind) {
    case "github":
      return <Github size={12} strokeWidth={1.6} />;
    case "agent":
      return <Bot size={12} strokeWidth={1.6} className="text-primary" />;
    case "cli":
      return <Terminal size={12} strokeWidth={1.6} />;
    default:
      return <PenLine size={12} strokeWidth={1.6} />;
  }
}

export function AllActivityDrawer({
  open,
  onOpenChange,
  log,
  projectTitleFor,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  log: LogEntry[];
  projectTitleFor: (id?: string) => string | undefined;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className="flex h-full flex-col">
        <div className="mb-4">
          <p className="eyebrow">All activity</p>
          <p className="mt-1 text-[12px] text-foreground-secondary">
            Every update across your projects, newest first.
          </p>
        </div>
        {log.length === 0 ? (
          <p className="text-[13px] text-foreground-secondary">
            Nothing logged yet.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/50">
            {log.map((entry) => {
              const projectTitle = projectTitleFor(entry.projectId);
              return (
                <li key={entry.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
                    {actorIcon(entry.actor.kind)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] leading-5 text-foreground">
                      {entry.title}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-foreground-tertiary">
                      <span>{formatDate(entry.date)}</span>
                      <span className="opacity-70">{entry.actor.label}</span>
                      {projectTitle ? (
                        <span className="opacity-70">→ {projectTitle}</span>
                      ) : null}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
