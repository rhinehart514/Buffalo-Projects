"use client";

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconPencil,
  IconStar,
  IconTrophy,
  IconEye,
  IconEyeOff,
  IconTag,
  IconCheck,
  IconX,
} from "@tabler/icons-react";
import { useState, useCallback } from "react";

import type { Project, WorkEntry } from "@/types/accelerator";

// ── Helpers ───────────────────────────────────────────────────────

function formatDate(dateKey: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (dateKey === today) {
    return "Today";
  }
  if (dateKey === yesterday) {
    return "Yesterday";
  }
  return new Date(dateKey + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function groupByDate(entries: WorkEntry[]): Map<string, WorkEntry[]> {
  const groups = new Map<string, WorkEntry[]>();
  for (const entry of entries) {
    const key = entry.dateKey;
    const existing = groups.get(key);
    if (existing) {
      existing.push(entry);
    } else {
      groups.set(key, [entry]);
    }
  }
  return groups;
}

function sourceIcon(source: WorkEntry["source"]) {
  switch (source) {
    case "github_commit":
    case "github_release":
      return <IconBrandGithub size={14} className="text-muted-foreground" />;
    case "gbp_review":
      return <IconStar size={14} className="text-muted-foreground" />;
    case "gbp_milestone":
      return <IconTrophy size={14} className="text-muted-foreground" />;
    case "linkedin_import":
    case "linkedin_post":
      return <IconBrandLinkedin size={14} className="text-muted-foreground" />;
    default:
      return <IconPencil size={14} className="text-muted-foreground" />;
  }
}

// ── Entry Row ─────────────────────────────────────────────────────

interface EntryRowProps {
  entry: WorkEntry;
  projectName?: string;
  onUpdate: (
    entryId: string,
    data: { annotation?: string; visibility?: "public" | "private" },
  ) => Promise<void>;
}

function EntryRow({ entry, projectName, onUpdate }: EntryRowProps) {
  const [editing, setEditing] = useState(false);
  const [annotation, setAnnotation] = useState(entry.annotation ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = useCallback(async () => {
    setSaving(true);
    await onUpdate(entry.id, { annotation });
    setEditing(false);
    setSaving(false);
  }, [entry.id, annotation, onUpdate]);

  const toggleVisibility = useCallback(async () => {
    const next = entry.visibility === "public" ? "private" : "public";
    await onUpdate(entry.id, { visibility: next });
  }, [entry.id, entry.visibility, onUpdate]);

  return (
    <div className="group flex items-start gap-3 py-2">
      <span className="mt-0.5 shrink-0">{sourceIcon(entry.source)}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground leading-snug">{entry.title}</p>
        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
          {entry.githubData?.repoName && (
            <span className="inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
              {entry.githubData.repoName}
            </span>
          )}
          {projectName && (
            <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
              {projectName}
            </span>
          )}
        </div>
        {entry.annotation && !editing && (
          <p className="mt-1 text-xs text-muted-foreground italic">
            {entry.annotation}
          </p>
        )}
        {editing && (
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="text"
              value={annotation}
              onChange={(e) => setAnnotation(e.target.value)}
              placeholder="Add a note..."
              className="flex-1 rounded-md border border-border bg-input px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary"
              maxLength={500}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  void handleSave();
                }
                if (e.key === "Escape") {
                  setEditing(false);
                }
              }}
            />
            <button
              onClick={() => void handleSave()}
              disabled={saving}
              className="text-primary hover:text-primary/80 disabled:opacity-50"
            >
              <IconCheck size={14} />
            </button>
            <button
              onClick={() => setEditing(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <IconX size={14} />
            </button>
          </div>
        )}
      </div>
      {/* Actions — show on hover */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          onClick={() => setEditing(!editing)}
          className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          title="Add note"
        >
          <IconTag size={13} />
        </button>
        <button
          onClick={() => void toggleVisibility()}
          className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          title={entry.visibility === "public" ? "Make private" : "Make public"}
        >
          {entry.visibility === "public" ? (
            <IconEye size={13} />
          ) : (
            <IconEyeOff size={13} />
          )}
        </button>
      </div>
    </div>
  );
}

// ── Activity Feed ─────────────────────────────────────────────────

interface ActivityFeedProps {
  entries: WorkEntry[];
  projects?: Project[];
  onUpdate: (
    entryId: string,
    data: { annotation?: string; visibility?: "public" | "private" },
  ) => Promise<void>;
  hasGithub: boolean;
  onConnectGithub?: () => void;
  connectingGithub?: boolean;
}

export function ActivityFeed({
  entries,
  projects = [],
  onUpdate,
  hasGithub,
  onConnectGithub,
  connectingGithub,
}: ActivityFeedProps) {
  const groups = groupByDate(entries);
  const projectMap = new Map(projects.map((p) => [p.id, p.title]));
  const sortedDates = [...groups.keys()].sort((a, b) => b.localeCompare(a));

  if (entries.length === 0 && !hasGithub) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center space-y-3">
        <p className="text-sm text-muted-foreground">No activity yet.</p>
        <p className="text-xs text-muted-foreground/70">
          Connect GitHub to auto-log your work, or add entries manually above.
        </p>
        {onConnectGithub && (
          <button
            onClick={onConnectGithub}
            disabled={connectingGithub}
            className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-4 py-2 text-xs text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            <IconBrandGithub size={14} />
            {connectingGithub ? "Connecting..." : "Connect GitHub"}
          </button>
        )}
      </div>
    );
  }

  if (entries.length === 0 && hasGithub) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          No work entries yet. Push a commit or add one manually.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {sortedDates.map((dateKey) => {
        const dayEntries = groups.get(dateKey)!;
        const commitCount = dayEntries.filter(
          (e) => e.source === "github_commit",
        ).length;
        const repoSet = new Set(
          dayEntries
            .filter((e) => e.githubData?.repoName)
            .map((e) => e.githubData!.repoName),
        );

        return (
          <div key={dateKey}>
            <div className="flex items-center gap-3 mb-2">
              <p className="text-xs font-semibold text-muted-foreground">
                {formatDate(dateKey)}
              </p>
              {commitCount > 0 && (
                <span className="text-[10px] text-muted-foreground/60">
                  {commitCount} commit{commitCount !== 1 ? "s" : ""}
                  {repoSet.size > 0 &&
                    ` across ${repoSet.size} repo${repoSet.size !== 1 ? "s" : ""}`}
                </span>
              )}
            </div>
            <div className="divide-y divide-border/50">
              {dayEntries.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  projectName={
                    entry.projectId
                      ? projectMap.get(entry.projectId)
                      : undefined
                  }
                  onUpdate={onUpdate}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
