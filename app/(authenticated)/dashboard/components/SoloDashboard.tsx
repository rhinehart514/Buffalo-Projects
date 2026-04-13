"use client";

import {
  IconBrandGithub,
  IconDownload,
  IconExternalLink,
  IconFolders,
  IconPlus,
  IconPlugConnected,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import type { LegacyWorkspace } from "../hooks/useDashboardData";

import { GitHubImportPicker } from "./GitHubImportPicker";

import {
  butterTransition,
  dashboardStagger,
  staggerItem,
  staggerContainer,
} from "@/lib/animations";
import type {
  Builder,
  Opportunity,
  Organization,
  Project,
  Vouch,
  WeeklyMilestone,
  WorkEntry,
} from "@/types/accelerator";

interface SoloDashboardProps {
  builder: Builder;
  displayName: string;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
  projects?: Project[];
  vouches?: Vouch[];
  workEntries?: WorkEntry[];
  organizations?: Organization[];
  legacyWorkspaces?: LegacyWorkspace[];
  justConnectedGithub?: boolean;
  onProjectsUpdated?: (projects: Project[]) => void;
}

// ── Onboarding (for brand new users) ────────────────────────────────

function OnboardingChecklist({
  hasGithub,
  hasProject,
}: {
  hasGithub: boolean;
  hasProject: boolean;
}) {
  const steps = [
    {
      done: hasGithub,
      label: "Connect GitHub",
      detail: "Auto-populate your studio with repos and activity",
      href: "/dashboard/integrations",
    },
    {
      done: hasProject,
      label: "Add a project",
      detail: "Showcase what you're building",
      action: true,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  if (completedCount === steps.length) {
    return null;
  }

  return (
    <m.div
      variants={staggerItem}
      className="rounded-xl border border-primary/20 bg-primary/[0.03] p-6"
    >
      <p className="text-sm font-semibold text-foreground mb-1">Get started</p>
      <p className="text-xs text-muted-foreground mb-4">
        Your studio builds itself as you connect tools and add projects.
      </p>
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="space-y-3"
      >
        {steps.map((step) => {
          const content = (
            <div className="flex items-center gap-3 group">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold ${
                  step.done
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-500"
                    : "border-border text-muted-foreground/40"
                }`}
              >
                {step.done ? "\u2713" : ""}
              </span>
              <div className="min-w-0 flex-1">
                <span
                  className={`text-sm ${
                    step.done
                      ? "text-muted-foreground line-through"
                      : "text-foreground group-hover:text-primary"
                  } transition-colors`}
                >
                  {step.label}
                </span>
                {!step.done && (
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {step.detail}
                  </p>
                )}
              </div>
              {!step.done && (
                <span className="text-primary text-xs ml-auto group-hover:translate-x-0.5 transition-transform">
                  &rarr;
                </span>
              )}
            </div>
          );

          return (
            <m.div key={step.label} variants={staggerItem}>
              {step.action ? (
                <div className="cursor-default">{content}</div>
              ) : (
                <Link href={step.href ?? "#"} className="no-underline block">
                  {content}
                </Link>
              )}
            </m.div>
          );
        })}
      </m.div>
    </m.div>
  );
}

// ── Studio Project Card ─────────────────────────────────────────────

function StudioProjectCard({
  id,
  title,
  description,
  entryCount,
  lastActive,
  recentDays,
  privacy,
}: {
  id: string;
  title: string;
  description: string;
  entryCount: number;
  lastActive?: Date;
  recentDays: Set<string>;
  privacy?: string;
}) {
  // Mini 7-day streak for this project
  const miniCells = useMemo(() => {
    const today = new Date();
    const cells: boolean[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      cells.push(recentDays.has(d.toISOString().slice(0, 10)));
    }
    return cells;
  }, [recentDays]);

  const lastActiveLabel = lastActive
    ? (() => {
        const diff = Date.now() - new Date(lastActive).getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        if (days === 0) {
          return "today";
        }
        if (days === 1) {
          return "yesterday";
        }
        if (days < 7) {
          return `${days}d ago`;
        }
        if (days < 30) {
          return `${Math.floor(days / 7)}w ago`;
        }
        return `${Math.floor(days / 30)}mo ago`;
      })()
    : null;

  return (
    <Link
      href={`/dashboard/projects/${id}`}
      className="block no-underline group"
    >
      <m.div
        variants={staggerItem}
        className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/10 h-full"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
            {title}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {privacy === "public" && (
              <span className="text-[9px] text-emerald-400 font-medium uppercase tracking-wider">
                Public
              </span>
            )}
            {lastActiveLabel && (
              <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                {lastActiveLabel}
              </span>
            )}
          </div>
        </div>

        {/* Mini 7-day streak + entry count */}
        <div className="flex items-center gap-2 mb-2">
          <div className="flex gap-[2px]">
            {miniCells.map((active, i) => (
              <div
                key={i}
                className={`h-2 w-2 rounded-sm ${active ? "bg-emerald-500/60" : "bg-card"}`}
              />
            ))}
          </div>
          {entryCount > 0 && (
            <span className="text-[10px] font-mono text-muted-foreground">
              {entryCount} entr{entryCount !== 1 ? "ies" : "y"}
            </span>
          )}
        </div>

        <p className="text-xs text-muted-foreground line-clamp-2">
          {description || "No description yet"}
        </p>
      </m.div>
    </Link>
  );
}

// ── Inline Create Project Form ──────────────────────────────────────

function InlineCreateProject({
  onCreated,
  onCancel,
}: {
  onCreated: (project: Project) => void;
  onCancel: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const handleCreate = useCallback(async () => {
    if (!title.trim()) {
      toast.error("Project title is required.");
      return;
    }

    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in.");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const errorData: { error?: string } | null = await res
          .json()
          .then((d: { error?: string }) => d)
          .catch(() => null);
        toast.error(
          errorData?.error ?? "Couldn't create project. Please try again.",
        );
        return;
      }

      const result = (await res.json()) as { project: Project };
      onCreated(result.project);
      toast.success("Project added!");
    } finally {
      setSubmitting(false);
    }
  }, [title, description, onCreated]);

  return (
    <m.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="rounded-xl border border-border bg-card p-5 space-y-3"
    >
      <p className="text-sm font-medium text-foreground">New Project</p>
      <div className="space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Project name"
          autoFocus
          className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !submitting) {
              void handleCreate();
            }
            if (e.key === "Escape") {
              onCancel();
            }
          }}
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What are you building? (optional)"
          rows={2}
          className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => void handleCreate()}
          disabled={!title.trim() || submitting}
          className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          {submitting ? "Creating..." : "Create"}
        </button>
      </div>
    </m.div>
  );
}

// ── Recent Activity Strip ───────────────────────────────────────────

function RecentActivity({ entries }: { entries: WorkEntry[] }) {
  if (entries.length === 0) {
    return null;
  }

  const recent = entries.slice(0, 5);

  const sourceLabel: Record<string, string> = {
    github_commit: "commit",
    github_release: "release",
    manual: "manual",
    gbp_review: "review",
    linkedin_import: "linkedin",
  };

  return (
    <m.div variants={staggerItem}>
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-3">
        Recent Activity
      </p>
      <div className="space-y-1.5">
        {recent.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs hover:bg-card/50 transition-colors"
          >
            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[9px] font-mono text-muted-foreground uppercase">
              {sourceLabel[entry.source] ?? entry.source}
            </span>
            <span className="text-foreground truncate flex-1">
              {entry.title}
            </span>
            <span className="text-[10px] text-muted-foreground/50 shrink-0">
              {entry.dateKey}
            </span>
          </div>
        ))}
      </div>
    </m.div>
  );
}

// ── Main Dashboard (Studio Layout) ──────────────────────────────────

export function SoloDashboard({
  builder,
  displayName,
  projects = [],
  vouches: _vouches = [],
  workEntries = [],
  organizations = [],
  legacyWorkspaces = [],
  justConnectedGithub = false,
  onProjectsUpdated,
}: SoloDashboardProps) {
  const hasGithub = !!builder.githubUsername;
  const hasProjects = projects.length > 0 || legacyWorkspaces.length > 0;
  const isNew = !hasGithub && !hasProjects && workEntries.length === 0;
  const [showImportPicker, setShowImportPicker] = useState(
    justConnectedGithub && hasGithub,
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [localProjects, setLocalProjects] = useState<Project[]>([]);

  // Merge server projects + locally created ones
  const allProjects = useMemo(
    () => [...projects, ...localProjects],
    [projects, localProjects],
  );

  // Build a map of projectId → entry days for mini streaks
  const entryDaysByProject = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const entry of workEntries) {
      if (entry.projectId) {
        if (!map.has(entry.projectId)) {
          map.set(entry.projectId, new Set());
        }
        map.get(entry.projectId)!.add(entry.dateKey);
      }
    }
    return map;
  }, [workEntries]);

  // Entry counts per project
  const entryCountByProject = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of workEntries) {
      if (entry.projectId) {
        counts.set(entry.projectId, (counts.get(entry.projectId) ?? 0) + 1);
      }
    }
    return counts;
  }, [workEntries]);

  // Sort projects by most recently active
  const sortedProjects = useMemo(() => {
    return [...allProjects].sort((a, b) => {
      const aTime = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
      const bTime = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [allProjects]);

  // Project count summary
  const publicCount = allProjects.filter((p) => p.privacy === "public").length;

  // Streak: count unique active days in the last 7 days
  const streakDays = useMemo(() => {
    const today = new Date();
    const days = new Set<string>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (workEntries.some((e) => e.dateKey === key)) {
        days.add(key);
      }
    }
    return days.size;
  }, [workEntries]);

  return (
    <div className="h-dvh flex flex-col overflow-y-auto text-foreground selection:bg-primary/20">
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="flex-1 min-h-0 px-5 py-6 md:px-8"
      >
        <div className="mx-auto max-w-5xl">
          {/* ── Hero Bar ─────────────────────────────────────── */}
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={butterTransition}
            className="mb-8"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                  {displayName}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {builder.oneLiner || "Your studio"}
                </p>
              </div>
              {builder.handle && (
                <Link
                  href={`/b/${builder.handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-foreground/10 transition-colors no-underline shrink-0"
                >
                  Preview page
                  <IconExternalLink size={12} stroke={1.5} />
                </Link>
              )}
            </div>

            {/* Quick stats row */}
            <div className="mt-4 flex items-center gap-6">
              {allProjects.length > 0 && (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold tabular-nums">
                    {allProjects.length}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    project{allProjects.length !== 1 ? "s" : ""}
                  </span>
                </div>
              )}
              {publicCount > 0 && (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold tabular-nums text-emerald-400">
                    {publicCount}
                  </span>
                  <span className="text-xs text-muted-foreground">public</span>
                </div>
              )}
              {workEntries.length > 0 && (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold tabular-nums">
                    {workEntries.length}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    entr{workEntries.length !== 1 ? "ies" : "y"}
                  </span>
                </div>
              )}
              {streakDays > 0 && (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold tabular-nums text-primary">
                    {streakDays}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    day{streakDays !== 1 ? "s" : ""} this week
                  </span>
                </div>
              )}
            </div>
          </m.div>

          {/* ── Two-panel layout ──────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8">
            {/* ── Main: Projects ──────────────────────────────── */}
            <div className="min-w-0 space-y-6">
              {/* Onboarding — new users only */}
              {isNew && (
                <m.div variants={staggerItem}>
                  <OnboardingChecklist
                    hasGithub={hasGithub}
                    hasProject={allProjects.length > 0}
                  />
                </m.div>
              )}

              {/* GitHub Import Picker */}
              {showImportPicker && hasGithub && (
                <m.div variants={staggerItem}>
                  <GitHubImportPicker
                    onClose={() => setShowImportPicker(false)}
                    onImported={(imported) => {
                      setShowImportPicker(false);
                      setLocalProjects((prev) => [...prev, ...imported]);
                      onProjectsUpdated?.(imported);
                    }}
                  />
                </m.div>
              )}

              {/* Projects header */}
              <m.div variants={staggerItem}>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Projects
                  </p>
                  <div className="flex items-center gap-2">
                    {hasGithub && !showImportPicker && (
                      <button
                        onClick={() => {
                          setShowImportPicker(true);
                          setShowCreateForm(false);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <IconDownload size={12} />
                        Import
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setShowCreateForm((v) => !v);
                        setShowImportPicker(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:text-primary/80 transition-colors"
                    >
                      <IconPlus size={12} />
                      Add project
                    </button>
                  </div>
                </div>

                {/* Inline create form */}
                {showCreateForm && (
                  <div className="mb-4">
                    <InlineCreateProject
                      onCreated={(project) => {
                        setLocalProjects((prev) => [...prev, project]);
                        onProjectsUpdated?.([project]);
                        setShowCreateForm(false);
                      }}
                      onCancel={() => setShowCreateForm(false)}
                    />
                  </div>
                )}

                {sortedProjects.length === 0 &&
                legacyWorkspaces.length === 0 &&
                !showCreateForm ? (
                  <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
                    <IconFolders
                      size={28}
                      className="text-muted-foreground/20 mx-auto mb-3"
                    />
                    <p className="text-sm font-medium text-foreground mb-1">
                      No projects yet
                    </p>
                    <p className="text-xs text-muted-foreground mb-4">
                      Add a project to start curating your work.
                    </p>
                    <div className="flex items-center justify-center gap-3">
                      {hasGithub && (
                        <button
                          onClick={() => setShowImportPicker(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2.5 text-xs font-medium text-foreground hover:bg-secondary transition-all"
                        >
                          <IconDownload size={14} />
                          Import from GitHub
                        </button>
                      )}
                      <button
                        onClick={() => setShowCreateForm(true)}
                        className="inline-flex items-center rounded-lg bg-primary px-4 py-2.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all"
                      >
                        Add manually
                      </button>
                    </div>
                  </div>
                ) : sortedProjects.length > 0 || legacyWorkspaces.length > 0 ? (
                  <m.div
                    variants={staggerContainer}
                    initial="initial"
                    animate="animate"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    {sortedProjects.map((p) => (
                      <StudioProjectCard
                        key={p.id}
                        id={p.id}
                        title={p.title}
                        description={p.description}
                        privacy={p.privacy}
                        entryCount={entryCountByProject.get(p.id) ?? 0}
                        lastActive={p.lastActiveAt}
                        recentDays={entryDaysByProject.get(p.id) ?? new Set()}
                      />
                    ))}

                    {legacyWorkspaces.map((ws) => (
                      <m.div
                        key={ws.id}
                        variants={staggerItem}
                        className="rounded-xl border border-border bg-card p-4"
                      >
                        <p className="text-sm font-semibold text-foreground truncate mb-1">
                          {ws.projectName || "Untitled Project"}
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {ws.oneLiner || ws.description || "Legacy project"}
                        </p>
                        {ws.stage && (
                          <span className="mt-2 inline-block rounded-full bg-secondary px-2 py-0.5 text-[9px] font-medium text-muted-foreground uppercase tracking-wider">
                            {ws.stage}
                          </span>
                        )}
                      </m.div>
                    ))}
                  </m.div>
                ) : null}
              </m.div>
            </div>

            {/* ── Side Panel ──────────────────────────────────── */}
            <aside className="space-y-6">
              {/* Activity feed */}
              <RecentActivity entries={workEntries} />

              {/* Integrations status */}
              <m.div variants={staggerItem}>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-3">
                  Integrations
                </p>
                <div className="space-y-2">
                  <Link
                    href="/dashboard/integrations"
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/10 no-underline"
                  >
                    <IconBrandGithub
                      size={16}
                      stroke={1.5}
                      className={
                        hasGithub
                          ? "text-foreground"
                          : "text-muted-foreground/40"
                      }
                    />
                    <span className="text-xs text-foreground flex-1">
                      GitHub
                    </span>
                    <span
                      className={`text-[9px] font-medium uppercase tracking-wider ${hasGithub ? "text-emerald-400" : "text-muted-foreground/50"}`}
                    >
                      {hasGithub ? "Connected" : "Connect"}
                    </span>
                  </Link>
                  <Link
                    href="/dashboard/integrations"
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/10 no-underline"
                  >
                    <IconPlugConnected
                      size={16}
                      stroke={1.5}
                      className="text-muted-foreground/40"
                    />
                    <span className="text-xs text-muted-foreground flex-1">
                      More integrations
                    </span>
                    <span className="text-[10px] text-muted-foreground/50">
                      &rarr;
                    </span>
                  </Link>
                </div>
              </m.div>

              {/* Organizations */}
              {organizations.length > 0 && (
                <m.div variants={staggerItem}>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-3">
                    Organizations
                  </p>
                  <div className="space-y-2">
                    {organizations.map((org) => (
                      <Link
                        key={org.id}
                        href={`/org/${org.slug}`}
                        className="block rounded-lg border border-border bg-card p-3 hover:border-foreground/10 transition-all no-underline"
                      >
                        <p className="text-xs font-semibold text-foreground">
                          {org.name}
                        </p>
                        <p className="text-[10px] text-primary mt-0.5">
                          View dashboard &rarr;
                        </p>
                      </Link>
                    ))}
                  </div>
                </m.div>
              )}
            </aside>
          </div>
        </div>
      </m.div>
    </div>
  );
}
