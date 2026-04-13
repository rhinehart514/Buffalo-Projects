"use client";

import {
  IconBrandGithub,
  IconDownload,
  IconExternalLink,
  IconFlame,
  IconPlus,
  IconPlugConnected,
  IconSend,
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

// ── Quick Capture ────────────────────────────────────────────────────

function QuickCapture({
  projectId,
  onEntryCreated,
}: {
  projectId?: string;
  onEntryCreated: (entry: WorkEntry) => void;
}) {
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    const title = value.trim();
    if (!title) {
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
      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title, projectId }),
      });

      if (!res.ok) {
        toast.error("Could not save entry. Try again.");
        return;
      }

      const data = (await res.json()) as { entry: WorkEntry };
      onEntryCreated(data.entry);
      setValue("");
      toast.success("Logged.");
    } catch {
      toast.error("Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }, [value, projectId, onEntryCreated]);

  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="What did you ship today?"
        className="flex-1 rounded-lg border border-border bg-input px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !submitting && value.trim()) {
            void handleSubmit();
          }
        }}
      />
      <button
        onClick={() => void handleSubmit()}
        disabled={!value.trim() || submitting}
        className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
        aria-label="Log entry"
      >
        <IconSend size={16} stroke={1.5} />
      </button>
    </div>
  );
}

// ── Activity Pulse (14-day dots) ─────────────────────────────────────

function ActivityPulse({ workEntries }: { workEntries: WorkEntry[] }) {
  const { days, activeDays } = useMemo(() => {
    const today = new Date();
    const d = Array.from({ length: 14 }, (_, i) => {
      const date = new Date(today);
      date.setDate(date.getDate() - (13 - i));
      return date.toISOString().slice(0, 10);
    });
    const entryDates = new Set(workEntries.map((e) => e.dateKey));
    return {
      days: d,
      activeDays: d.filter((day) => entryDates.has(day)).length,
    };
  }, [workEntries]);

  const entryDates = useMemo(
    () => new Set(workEntries.map((e) => e.dateKey)),
    [workEntries],
  );

  return (
    <div className="flex items-center gap-3">
      <div
        className="flex items-center gap-1"
        aria-label={`${activeDays} of 14 days active`}
      >
        {days.map((day) => (
          <div
            key={day}
            className={`h-2.5 w-2.5 rounded-full transition-colors ${
              entryDates.has(day) ? "bg-emerald-500" : "bg-muted-foreground/10"
            }`}
          />
        ))}
      </div>
      <span className="text-[10px] font-mono text-muted-foreground">
        {activeDays}/14d
      </span>
    </div>
  );
}

// ── Compact Opportunity Card ─────────────────────────────────────────

const TYPE_COLORS: Record<string, string> = {
  job: "text-blue-400",
  internship: "text-cyan-400",
  grant: "text-emerald-400",
  mentorship: "text-violet-400",
  event: "text-amber-400",
  resource: "text-rose-400",
  collaboration: "text-pink-400",
  competition: "text-orange-400",
};

function isUrgent(dateStr?: string): boolean {
  if (!dateStr) {
    return false;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return false;
  }
  const days = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return days >= 0 && days <= 3;
}

function formatDeadline(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return dateStr;
  }
  const days = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return "Closed";
  }
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  if (days <= 7) {
    return `${days}d left`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function CompactOpportunityCard({ opp }: { opp: Opportunity }) {
  const urgent = isUrgent(opp.deadline);

  return (
    <Link
      href={opp.link || `/dashboard/opportunities`}
      target={opp.link ? "_blank" : undefined}
      rel={opp.link ? "noopener noreferrer" : undefined}
      className="block no-underline group shrink-0 w-72"
    >
      <div className="rounded-xl border border-border bg-card p-4 h-full transition-colors hover:border-primary/20 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[9px] font-medium uppercase tracking-wider ${
              TYPE_COLORS[opp.type] ?? "text-muted-foreground"
            }`}
          >
            {opp.type}
          </span>
          {opp.deadline && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                urgent ? "text-amber-400" : "text-muted-foreground/50"
              }`}
            >
              {urgent && <IconFlame size={10} stroke={1.5} />}
              {formatDeadline(opp.deadline)}
            </span>
          )}
        </div>
        <p className="text-sm font-medium text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {opp.title}
        </p>
        <p className="text-[11px] text-muted-foreground">{opp.organization}</p>
      </div>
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

// ── Source label for activity entries ────────────────────────────────

const SOURCE_LABEL: Record<string, string> = {
  github_commit: "commit",
  github_release: "release",
  manual: "manual",
  gbp_review: "review",
  linkedin_import: "linkedin",
};

// ── Main Dashboard (Command Center Layout) ───────────────────────────

export function SoloDashboard({
  builder,
  displayName,
  projects = [],
  vouches: _vouches = [],
  workEntries = [],
  opportunities = [],
  organizations = [],
  legacyWorkspaces = [],
  justConnectedGithub = false,
  onProjectsUpdated,
}: SoloDashboardProps) {
  const hasGithub = !!builder.githubUsername;
  const [showImportPicker, setShowImportPicker] = useState(
    justConnectedGithub && hasGithub,
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [localProjects, setLocalProjects] = useState<Project[]>([]);
  const [localEntries, setLocalEntries] = useState<WorkEntry[]>([]);

  // Merge server + local data
  const allProjects = useMemo(
    () => [...projects, ...localProjects],
    [projects, localProjects],
  );
  const allEntries = useMemo(
    () => [...localEntries, ...workEntries],
    [workEntries, localEntries],
  );

  // Derived data
  const entryDaysByProject = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const entry of allEntries) {
      if (entry.projectId) {
        if (!map.has(entry.projectId)) {
          map.set(entry.projectId, new Set());
        }
        map.get(entry.projectId)!.add(entry.dateKey);
      }
    }
    return map;
  }, [allEntries]);

  const entryCountByProject = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of allEntries) {
      if (entry.projectId) {
        counts.set(entry.projectId, (counts.get(entry.projectId) ?? 0) + 1);
      }
    }
    return counts;
  }, [allEntries]);

  const sortedProjects = useMemo(() => {
    return [...allProjects].sort((a, b) => {
      const aTime = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : 0;
      const bTime = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [allProjects]);

  const activeProject = sortedProjects[0] ?? null;
  const otherProjects = sortedProjects.slice(1);
  const hasProjects = allProjects.length > 0 || legacyWorkspaces.length > 0;

  // Stats
  const publicCount = allProjects.filter((p) => p.privacy === "public").length;
  const streakDays = useMemo(() => {
    const today = new Date();
    const days = new Set<string>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (allEntries.some((e) => e.dateKey === key)) {
        days.add(key);
      }
    }
    return days.size;
  }, [allEntries]);

  // Recent entries for the active project module
  const recentEntries = useMemo(() => {
    if (!activeProject) {
      return allEntries.slice(0, 5);
    }
    const projectEntries = allEntries.filter(
      (e) => e.projectId === activeProject.id,
    );
    return projectEntries.length > 0
      ? projectEntries.slice(0, 5)
      : allEntries.slice(0, 5);
  }, [allEntries, activeProject]);

  // Sorted opportunities: featured first, then by deadline
  const sortedOpportunities = useMemo(() => {
    return [...opportunities].sort((a, b) => {
      if (a.featured && !b.featured) {
        return -1;
      }
      if (!a.featured && b.featured) {
        return 1;
      }
      if (a.deadline && b.deadline) {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      }
      if (a.deadline) {
        return -1;
      }
      return 0;
    });
  }, [opportunities]);

  const handleEntryCreated = useCallback((entry: WorkEntry) => {
    setLocalEntries((prev) => [entry, ...prev]);
  }, []);

  return (
    <div className="h-dvh flex flex-col overflow-y-auto text-foreground selection:bg-primary/20">
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="flex-1 min-h-0 px-5 py-6 md:px-8"
      >
        <div className="mx-auto max-w-3xl space-y-6">
          {/* ── Active Project Module (dominant) ────────────────── */}
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={butterTransition}
          >
            {activeProject ? (
              <div className="rounded-xl border border-border bg-card p-6 space-y-5">
                {/* Project header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
                      Active Project
                    </p>
                    <Link
                      href={`/dashboard/projects/${activeProject.id}`}
                      className="no-underline group"
                    >
                      <h1 className="text-xl font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors md:text-2xl">
                        {activeProject.title}
                      </h1>
                    </Link>
                    {activeProject.description && (
                      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                        {activeProject.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeProject.privacy === "public" && (
                      <span className="text-[9px] text-emerald-400 font-medium uppercase tracking-wider">
                        Public
                      </span>
                    )}
                    {builder.handle && (
                      <Link
                        href={`/b/${builder.handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-[11px] text-muted-foreground hover:text-foreground hover:border-foreground/10 transition-colors no-underline"
                      >
                        Preview
                        <IconExternalLink size={11} stroke={1.5} />
                      </Link>
                    )}
                  </div>
                </div>

                {/* Activity pulse */}
                <ActivityPulse workEntries={allEntries} />

                {/* Quick capture */}
                <QuickCapture
                  projectId={activeProject.id}
                  onEntryCreated={handleEntryCreated}
                />

                {/* Recent entries */}
                {recentEntries.length > 0 && (
                  <div className="space-y-1.5">
                    {recentEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center gap-3 rounded-lg px-3 py-1.5 text-xs hover:bg-secondary/30 transition-colors"
                      >
                        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[9px] font-mono text-muted-foreground uppercase">
                          {SOURCE_LABEL[entry.source] ?? entry.source}
                        </span>
                        <span className="text-foreground truncate flex-1">
                          {entry.title}
                        </span>
                        <span className="text-[10px] text-muted-foreground/50 shrink-0">
                          {entry.dateKey}
                        </span>
                      </div>
                    ))}
                    {allEntries.length > 5 && (
                      <Link
                        href="/dashboard/log"
                        className="block text-[11px] text-muted-foreground hover:text-primary transition-colors px-3 pt-1 no-underline"
                      >
                        View all activity &rarr;
                      </Link>
                    )}
                  </div>
                )}

                {/* No entries yet */}
                {recentEntries.length === 0 && (
                  <p className="text-xs text-muted-foreground/60 px-3">
                    No activity yet. Push a commit or log what you shipped.
                  </p>
                )}
              </div>
            ) : (
              /* ── Empty: No Projects (Onboarding-as-layout) ──── */
              <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-8 space-y-5">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                    {displayName}
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Your page builds itself as you add projects and connect
                    tools.
                  </p>
                </div>

                {!showCreateForm ? (
                  <div className="space-y-4">
                    <p className="text-base font-medium text-foreground">
                      What are you building?
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setShowCreateForm(true)}
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:brightness-110 transition-all"
                      >
                        <IconPlus size={16} />
                        Add a project
                      </button>
                      {hasGithub && !showImportPicker && (
                        <button
                          onClick={() => setShowImportPicker(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-3 text-sm text-foreground hover:bg-secondary transition-all"
                        >
                          <IconDownload size={14} />
                          Import from GitHub
                        </button>
                      )}
                    </div>
                    {!hasGithub && (
                      <Link
                        href="/dashboard/integrations"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
                      >
                        <IconBrandGithub size={14} stroke={1.5} />
                        Connect GitHub to auto-import repos
                      </Link>
                    )}
                  </div>
                ) : (
                  <InlineCreateProject
                    onCreated={(project) => {
                      setLocalProjects((prev) => [...prev, project]);
                      onProjectsUpdated?.([project]);
                      setShowCreateForm(false);
                    }}
                    onCancel={() => setShowCreateForm(false)}
                  />
                )}
              </div>
            )}
          </m.div>

          {/* GitHub Import Picker (when triggered) */}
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

          {/* ── Opportunities Strip ────────────────────────────── */}
          <m.div variants={staggerItem}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Opportunities
              </p>
              {sortedOpportunities.length > 0 && (
                <Link
                  href="/dashboard/opportunities"
                  className="text-[11px] text-muted-foreground hover:text-primary transition-colors no-underline"
                >
                  See all &rarr;
                </Link>
              )}
            </div>
            {sortedOpportunities.length > 0 ? (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-border">
                {sortedOpportunities.slice(0, 6).map((opp) => (
                  <CompactOpportunityCard key={opp.id} opp={opp} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-card/50 px-6 py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No opportunities yet.
                </p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  We are adding WNY grants, internships, and roles weekly.
                </p>
              </div>
            )}
          </m.div>

          {/* ── Page Health + Quick Stats ──────────────────────── */}
          {hasProjects && (
            <m.div variants={staggerItem}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Page health */}
                {builder.handle && (
                  <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                      Your Page
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-foreground/80 truncate">
                        buffaloprojects.com/b/{builder.handle}
                      </span>
                      <span
                        className={`text-[9px] font-medium uppercase tracking-wider ${publicCount > 0 ? "text-emerald-400" : "text-muted-foreground/50"}`}
                      >
                        {publicCount > 0 ? "Live" : "Draft"}
                      </span>
                    </div>
                    <Link
                      href={`/b/${builder.handle}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:text-primary/80 transition-colors no-underline"
                    >
                      Preview
                      <IconExternalLink size={11} stroke={1.5} />
                    </Link>
                  </div>
                )}

                {/* Quick stats */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Stats
                  </p>
                  <div className="flex items-center gap-5">
                    <div className="flex items-baseline gap-1">
                      <span className="text-lg font-semibold tabular-nums">
                        {allProjects.length}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        project{allProjects.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    {allEntries.length > 0 && (
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-semibold tabular-nums">
                          {allEntries.length}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          entries
                        </span>
                      </div>
                    )}
                    {streakDays > 0 && (
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-semibold tabular-nums text-primary">
                          {streakDays}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          day{streakDays !== 1 ? "s" : ""} this week
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </m.div>
          )}

          {/* ── Other Projects ─────────────────────────────────── */}
          {(otherProjects.length > 0 || legacyWorkspaces.length > 0) && (
            <m.div variants={staggerItem}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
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
                    Add
                  </button>
                </div>
              </div>

              {showCreateForm && activeProject && (
                <div className="mb-3">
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

              <m.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                {otherProjects.map((p) => (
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
            </m.div>
          )}

          {/* ── Integrations ───────────────────────────────────── */}
          <m.div variants={staggerItem}>
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
              Integrations
            </p>
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard/integrations"
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/10 no-underline"
              >
                <IconBrandGithub
                  size={14}
                  stroke={1.5}
                  className={
                    hasGithub ? "text-foreground" : "text-muted-foreground/40"
                  }
                />
                <span className="text-xs text-foreground">GitHub</span>
                <span
                  className={`text-[9px] font-medium uppercase tracking-wider ${hasGithub ? "text-emerald-400" : "text-muted-foreground/50"}`}
                >
                  {hasGithub ? "Connected" : "Connect"}
                </span>
              </Link>
              <Link
                href="/dashboard/integrations"
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/10 no-underline"
              >
                <IconPlugConnected
                  size={14}
                  stroke={1.5}
                  className="text-muted-foreground/40"
                />
                <span className="text-xs text-muted-foreground">More</span>
              </Link>
            </div>
          </m.div>

          {/* ── Organizations ──────────────────────────────────── */}
          {organizations.length > 0 && (
            <m.div variants={staggerItem}>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
                Organizations
              </p>
              <div className="flex items-center gap-3">
                {organizations.map((org) => (
                  <Link
                    key={org.id}
                    href={`/org/${org.slug}`}
                    className="rounded-lg border border-border bg-card px-4 py-2.5 hover:border-foreground/10 transition-all no-underline"
                  >
                    <p className="text-xs font-semibold text-foreground">
                      {org.name}
                    </p>
                  </Link>
                ))}
              </div>
            </m.div>
          )}
        </div>
      </m.div>
    </div>
  );
}
