"use client";

import { IconExternalLink, IconFolders } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useMemo, useState } from "react";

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
  hasWorkspace,
}: {
  hasGithub: boolean;
  hasProject: boolean;
  hasWorkspace: boolean;
}) {
  const steps = [
    {
      done: hasGithub,
      label: "Connect GitHub",
      detail: "Auto-populate your dashboard with repos and activity",
      href: "/dashboard/integrations",
    },
    {
      done: hasProject || hasWorkspace,
      label: "Add a project",
      detail: "Showcase what you're building",
      href: "/dashboard/projects",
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
        Your dashboard builds itself as you connect tools and add projects.
      </p>
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="space-y-3"
      >
        {steps.map((step) => (
          <m.div key={step.label} variants={staggerItem}>
            <Link
              href={step.href}
              className="flex items-center gap-3 no-underline group"
            >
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
            </Link>
          </m.div>
        ))}
      </m.div>
    </m.div>
  );
}

// ── Build Streak ────────────────────────────────────────────────────

function BuildStreak({ workEntries }: { workEntries: WorkEntry[] }) {
  const { streak, cells } = useMemo(() => {
    const today = new Date();
    const entryDays = new Set(workEntries.map((e) => e.dateKey));

    // Compute streak (consecutive days ending today or yesterday)
    let streakCount = 0;
    const d = new Date(today);
    // Allow streak to count today even if it's still ongoing
    for (let i = 0; i < 365; i++) {
      const key = d.toISOString().slice(0, 10);
      if (entryDays.has(key)) {
        streakCount++;
        d.setDate(d.getDate() - 1);
      } else if (i === 0) {
        // Today has no entries yet — check from yesterday
        d.setDate(d.getDate() - 1);
        continue;
      } else {
        break;
      }
    }

    // Build 28-day cell grid (4 weeks)
    const dayCells: { key: string; count: number }[] = [];
    for (let i = 27; i >= 0; i--) {
      const cellDate = new Date(today);
      cellDate.setDate(cellDate.getDate() - i);
      const key = cellDate.toISOString().slice(0, 10);
      const count = workEntries.filter((e) => e.dateKey === key).length;
      dayCells.push({ key, count });
    }

    const maxCount = Math.max(...dayCells.map((c) => c.count), 1);

    return {
      streak: streakCount,
      cells: dayCells.map((c) => ({
        ...c,
        level:
          c.count === 0
            ? 0
            : c.count / maxCount < 0.25
              ? 1
              : c.count / maxCount < 0.5
                ? 2
                : c.count / maxCount < 0.75
                  ? 3
                  : 4,
      })),
    };
  }, [workEntries]);

  const streakColors = [
    "bg-card",
    "bg-emerald-500/20",
    "bg-emerald-500/40",
    "bg-emerald-500/60",
    "bg-emerald-500/85",
  ];

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-end gap-[2px]">
        {cells.map((cell) => (
          <div
            key={cell.key}
            className={`h-2.5 w-2.5 rounded-sm ${streakColors[cell.level]}`}
            title={`${cell.key}: ${cell.count} entries`}
          />
        ))}
      </div>
      <span className="text-xs font-mono text-muted-foreground whitespace-nowrap">
        {streak > 0 ? `${streak}-day streak` : "Start your streak"}
      </span>
    </div>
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
}: {
  id: string;
  title: string;
  description: string;
  entryCount: number;
  lastActive?: Date;
  recentDays: Set<string>;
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
        className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/10"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
            {title}
          </p>
          {lastActiveLabel && (
            <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
              {lastActiveLabel}
            </span>
          )}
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

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col overflow-y-auto text-foreground selection:bg-primary/20">
      {/* ── Header ──────────────────────────────────────────── */}
      <m.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={butterTransition}
        className="shrink-0 px-5 pt-5 pb-4 md:px-6 md:pt-6"
      >
        <div className="max-w-3xl mx-auto">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
                {displayName}
              </h1>
              <div className="mt-2">
                <BuildStreak workEntries={workEntries} />
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {builder.handle && (
                <Link
                  href={`/b/${builder.handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-foreground/10 transition-colors no-underline"
                >
                  Preview page
                  <IconExternalLink size={12} stroke={1.5} />
                </Link>
              )}
            </div>
          </div>
        </div>
      </m.div>

      {/* ── Studio Content ─────────────────────────────────── */}
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="flex-1 min-h-0 px-5 pb-6 md:px-6"
      >
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Onboarding — new users only */}
          {isNew && (
            <m.div variants={staggerItem}>
              <OnboardingChecklist
                hasGithub={hasGithub}
                hasProject={projects.length > 0}
                hasWorkspace={legacyWorkspaces.length > 0}
              />
            </m.div>
          )}

          {/* GitHub Import Picker — shown after first GitHub connect */}
          {showImportPicker && hasGithub && (
            <m.div variants={staggerItem}>
              <GitHubImportPicker
                onClose={() => setShowImportPicker(false)}
                onImported={(imported) => {
                  setShowImportPicker(false);
                  onProjectsUpdated?.(imported);
                }}
              />
            </m.div>
          )}

          {/* Projects — the main content */}
          <m.div variants={staggerItem}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Your Projects
              </p>
              <Link
                href="/dashboard/projects"
                className="text-[11px] text-primary hover:text-primary/80 transition-colors no-underline"
              >
                Manage &rarr;
              </Link>
            </div>

            {!hasProjects ? (
              <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center">
                <IconFolders
                  size={24}
                  className="text-muted-foreground/30 mx-auto mb-2"
                />
                <p className="text-sm text-foreground mb-1">No projects yet</p>
                <p className="text-xs text-muted-foreground mb-3">
                  Add a project to start logging your work.
                </p>
                <Link
                  href="/dashboard/projects"
                  className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all no-underline"
                >
                  Add your first project
                </Link>
              </div>
            ) : (
              <m.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                {projects.map((p) => (
                  <StudioProjectCard
                    key={p.id}
                    id={p.id}
                    title={p.title}
                    description={p.description}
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

                {/* New project CTA card */}
                <Link href="/dashboard/projects" className="no-underline block">
                  <div className="rounded-xl border border-dashed border-border bg-transparent p-4 h-full flex items-center justify-center min-h-[100px] hover:border-foreground/10 transition-colors">
                    <span className="text-xs text-muted-foreground">
                      + New project
                    </span>
                  </div>
                </Link>
              </m.div>
            )}
          </m.div>

          {/* Quick Actions */}
          {!isNew && (
            <m.div variants={staggerItem} className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/dashboard/log"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/10 transition-colors no-underline"
              >
                Activity log
              </Link>
              <Link
                href="/dashboard/integrations"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/10 transition-colors no-underline"
              >
                {hasGithub ? "Integrations" : "Connect GitHub"}
              </Link>
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/10 transition-colors no-underline"
              >
                Settings
              </Link>
            </m.div>
          )}

          {/* Organizations (if any) */}
          {organizations.length > 0 && (
            <m.div variants={staggerItem} className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Organizations
              </p>
              {organizations.map((org) => (
                <Link
                  key={org.id}
                  href={`/org/${org.slug}`}
                  className="block rounded-xl border border-border bg-card p-3 hover:border-foreground/10 transition-all no-underline"
                >
                  <p className="text-xs font-semibold text-foreground">
                    {org.name}
                  </p>
                  <p className="text-[10px] text-primary mt-0.5">
                    View dashboard &rarr;
                  </p>
                </Link>
              ))}
            </m.div>
          )}
        </div>
      </m.div>
    </div>
  );
}
