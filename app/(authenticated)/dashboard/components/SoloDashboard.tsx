"use client";

import {
  IconBrandGithub,
  IconFolders,
  IconExternalLink,
  IconUsers,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import type { LegacyWorkspace } from "../hooks/useDashboardData";

import { BuilderPulse } from "./BuilderPulse";
import { GitHubImportPicker } from "./GitHubImportPicker";
import { RecentActivityStrip } from "./RecentActivityStrip";

import { useCountUp } from "@/hooks/useCountUp";
import {
  butterTransition,
  dashboardStagger,
  staggerItem,
  staggerContainer,
  liftHover,
} from "@/lib/animations";
import type {
  Builder,
  GitHubStats,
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

// ── Stat Card ────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail?: string;
}) {
  const animatedValue = useCountUp(value);
  return (
    <m.div
      variants={staggerItem}
      {...liftHover}
      className="rounded-xl border border-border bg-card p-3 text-center transition-colors hover:border-foreground/10"
    >
      <p className="text-2xl font-bold text-foreground tabular-nums tracking-tight">
        {animatedValue}
      </p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1 font-medium">
        {label}
      </p>
      {detail && (
        <p className="text-[10px] text-muted-foreground/60 mt-0.5">{detail}</p>
      )}
    </m.div>
  );
}

// ── GitHub Section (inline on dashboard) ─────────────────────────────

function GitHubSection({
  stats,
  username,
}: {
  stats: GitHubStats;
  username: string;
}) {
  const maxCommits = Math.max(...stats.commitActivity, 1);

  function getHeatColor(count: number): string {
    if (count === 0) {
      return "bg-muted-foreground/10";
    }
    const ratio = count / maxCommits;
    if (ratio < 0.25) {
      return "bg-emerald-500/30";
    }
    if (ratio < 0.5) {
      return "bg-emerald-500/50";
    }
    if (ratio < 0.75) {
      return "bg-emerald-500/70";
    }
    return "bg-emerald-500";
  }

  const totalBytes = Object.values(stats.languages).reduce((a, b) => a + b, 0);
  const topLangs = Object.entries(stats.languages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const langColors: Record<string, string> = {
    TypeScript: "bg-blue-500",
    JavaScript: "bg-yellow-500",
    Python: "bg-green-500",
    Go: "bg-cyan-500",
    Rust: "bg-orange-500",
    Java: "bg-red-500",
    Ruby: "bg-rose-500",
    CSS: "bg-purple-500",
    HTML: "bg-amber-500",
    Shell: "bg-lime-500",
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <IconBrandGithub size={16} className="text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">GitHub</h3>
        </div>
        <a
          href={`https://github.com/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline flex items-center gap-1"
        >
          @{username}
          <IconExternalLink size={10} />
        </a>
      </div>

      {/* Contribution heatmap */}
      <div>
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
          52-week activity
        </p>
        <m.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex items-end gap-[2px]"
        >
          {stats.commitActivity.map((count, i) => (
            <m.div
              key={i}
              variants={{
                initial: { opacity: 0, scaleY: 0 },
                animate: { opacity: 1, scaleY: 1 },
              }}
              transition={{ duration: 0.1, delay: i * 0.01 }}
              className={`flex-1 rounded-sm ${getHeatColor(count)}`}
              style={{
                height: `${Math.max(4, (count / maxCommits) * 32)}px`,
              }}
              aria-label={`Week ${i + 1}: ${count} commits`}
              title={`Week ${i + 1}: ${count} commits`}
            />
          ))}
        </m.div>
      </div>

      {/* Languages */}
      {topLangs.length > 0 && (
        <div>
          <div className="flex h-2 rounded-full overflow-hidden mb-2">
            {topLangs.map(([lang, bytes]) => (
              <div
                key={lang}
                className={`${langColors[lang] ?? "bg-muted-foreground/40"}`}
                style={{ width: `${(bytes / totalBytes) * 100}%` }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            {topLangs.map(([lang, bytes]) => (
              <span
                key={lang}
                className="flex items-center gap-1.5 text-[10px] text-muted-foreground"
              >
                <span
                  className={`inline-block h-2 w-2 rounded-full ${langColors[lang] ?? "bg-muted-foreground/40"}`}
                />
                {lang} · {Math.round((bytes / totalBytes) * 100)}%
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Summary row */}
      <div className="flex items-center gap-4 pt-2 border-t border-border/50">
        <span className="text-[10px] text-muted-foreground">
          {stats.repoCount} repos
        </span>
        <span className="text-[10px] text-muted-foreground">
          {stats.totalStars} stars
        </span>
        {stats.recentCommits[0] && (
          <span className="text-[10px] text-muted-foreground">
            Last commit: {stats.recentCommits[0].repo}
          </span>
        )}
      </div>
    </div>
  );
}

// ── GitHub Connect CTA ───────────────────────────────────────────────

function ConnectGitHubCard() {
  const [connecting, setConnecting] = useState(false);

  const handleConnect = useCallback(() => {
    setConnecting(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in to connect GitHub.");
          setConnecting(false);
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error || "GitHub connection is not available right now.",
          );
          setConnecting(false);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not start GitHub connection. Please try again.");
        setConnecting(false);
      } catch (err) {
        console.error("Failed to res:", err);
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(false);
      }
    })();
  }, []);

  return (
    <div className="rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <IconBrandGithub size={20} className="text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Connect GitHub
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your repos, languages, and commits automatically populate your
            dashboard.
          </p>
        </div>
        <button
          onClick={handleConnect}
          disabled={connecting}
          className="shrink-0 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
        >
          {connecting ? "Connecting..." : "Connect"}
        </button>
      </div>
    </div>
  );
}

// ── Project Cards (auto-populated) ───────────────────────────────────

function ProjectCard({
  title,
  description,
  badge,
  url,
  activityCount,
}: {
  title: string;
  description: string;
  badge?: string;
  url?: string;
  activityCount?: number;
}) {
  return (
    <m.div
      variants={staggerItem}
      {...liftHover}
      className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/10"
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <p className="text-sm font-semibold text-foreground truncate">
          {title}
        </p>
        <div className="flex items-center gap-1.5 shrink-0">
          {activityCount != null && activityCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-medium text-primary tabular-nums">
              {activityCount} entr{activityCount !== 1 ? "ies" : "y"}
            </span>
          )}
          {badge && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[9px] font-medium text-muted-foreground uppercase tracking-wider">
              {badge}
            </span>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2">
        {description}
      </p>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 transition-colors no-underline mt-2"
        >
          Visit <IconExternalLink size={10} />
        </a>
      )}
    </m.div>
  );
}

function ProjectsSection({
  projects,
  legacyWorkspaces,
  githubRepos,
  workEntries = [],
}: {
  projects: Project[];
  legacyWorkspaces: LegacyWorkspace[];
  githubRepos: GitHubStats["topRepos"];
  workEntries?: WorkEntry[];
}) {
  // Build a map of projectId → entry count for activity badges
  const activityByProject = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of workEntries) {
      if (entry.projectId) {
        counts.set(entry.projectId, (counts.get(entry.projectId) ?? 0) + 1);
      }
    }
    return counts;
  }, [workEntries]);
  const hasContent =
    projects.length > 0 ||
    legacyWorkspaces.length > 0 ||
    githubRepos.length > 0;

  if (!hasContent) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center">
        <IconFolders
          size={24}
          className="text-muted-foreground/30 mx-auto mb-2"
        />
        <p className="text-sm text-muted-foreground">No projects yet.</p>
        <Link
          href="/dashboard/projects"
          className="text-xs text-primary hover:text-primary/80 transition-colors no-underline mt-1 inline-block"
        >
          Add your first project &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Your Projects
        </p>
        <Link
          href="/dashboard/projects"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          Manage &rarr;
        </Link>
      </div>

      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 md:grid-cols-2 gap-3"
      >
        {/* Builder projects (new system) */}
        {projects.map((p) => (
          <ProjectCard
            key={p.id}
            title={p.title}
            description={p.description || "No description"}
            url={p.projectUrl}
            activityCount={activityByProject.get(p.id)}
          />
        ))}

        {/* Legacy workspaces (old data — months ago) */}
        {legacyWorkspaces.map((ws) => (
          <ProjectCard
            key={ws.id}
            title={ws.projectName || "Untitled Project"}
            description={
              ws.oneLiner ||
              ws.valueProposition ||
              ws.description ||
              "Project from your workspace"
            }
            badge={ws.stage}
            url={ws.projectUrl}
          />
        ))}

        {/* GitHub repos (auto-populated from integration) */}
        {githubRepos.map((repo) => (
          <ProjectCard
            key={repo.name}
            title={repo.name}
            description={
              repo.description || `${repo.language || "Code"} repository`
            }
            badge="github"
            url={repo.url}
          />
        ))}
      </m.div>
    </div>
  );
}

// ── Cohort Join CTA ─────────────────────────────────────────────────

interface UpcomingCohort {
  id: string;
  name: string;
  status: "upcoming" | "active";
}

function CohortJoinCard({ builder }: { builder: Builder }) {
  const router = useRouter();
  const [cohort, setCohort] = useState<UpcomingCohort | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    // Don't fetch if already in a cohort
    if (builder.mode === "cohort") {
      setLoaded(true);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    fetch("/api/cohorts/active", { signal: controller.signal })
      .then(async (res) => {
        if (res.ok) {
          const data = (await res.json()) as { cohort: UpcomingCohort | null };
          setCohort(data.cohort ?? null);
        }
      })
      .catch(() => {
        // Non-critical -- fail silently
      })
      .finally(() => {
        clearTimeout(timeout);
        setLoaded(true);
      });

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [builder.mode]);

  const handleJoin = useCallback(async () => {
    if (!cohort) {
      return;
    }
    setJoining(true);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Please sign in to join.");
        setJoining(false);
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch(`/api/cohorts/${cohort.id}/join`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ track: builder.track || "builder" }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error || "Could not join cohort. Please try again.");
        setJoining(false);
        return;
      }

      const data = (await res.json()) as { podName: string };
      toast.success(`Joined ${cohort.name}! You're in ${data.podName}.`);
      router.push("/dashboard/pod");
    } catch {
      toast.error("Something went wrong. Please try again.");
      setJoining(false);
    }
  }, [cohort, builder.track, router]);

  // Already in a cohort -- show pod link instead
  if (builder.mode === "cohort") {
    return (
      <Link
        href="/dashboard/pod"
        className="block rounded-xl border border-primary/20 bg-primary/[0.03] p-5 hover:border-primary/40 transition-all no-underline"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <IconUsers size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">My Pod</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Check in with your cohort pod
            </p>
          </div>
          <span className="text-primary text-xs">&rarr;</span>
        </div>
      </Link>
    );
  }

  if (!loaded) {
    return null;
  }

  // No joinable cohort
  if (!cohort) {
    return (
      <div className="rounded-xl border border-border bg-card/50 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted-foreground/10">
            <IconUsers size={20} className="text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Next cohort coming soon
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              We will announce the next cohort on our site.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Joinable cohort available
  return (
    <div className="rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <IconUsers size={20} className="text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Join {cohort.name}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Get matched to a pod and start the 5-week program.
          </p>
        </div>
        <button
          onClick={() => void handleJoin()}
          disabled={joining}
          className="shrink-0 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
        >
          {joining ? "Joining..." : "Join"}
        </button>
      </div>
    </div>
  );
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

// ── Main Dashboard ──────────────────────────────────────────────────

export function SoloDashboard({
  builder,
  displayName,
  projects = [],
  vouches = [],
  workEntries = [],
  organizations = [],
  legacyWorkspaces = [],
  justConnectedGithub = false,
  onProjectsUpdated,
}: SoloDashboardProps) {
  const hasGithub = !!builder.githubUsername;
  const hasGithubStats = hasGithub && !!builder.githubStats;
  const hasProjects = projects.length > 0 || legacyWorkspaces.length > 0;
  const isNew = !hasGithub && !hasProjects && workEntries.length === 0;
  const [showImportPicker, setShowImportPicker] = useState(
    justConnectedGithub && hasGithub,
  );

  const workEntryDetail = useMemo(() => {
    const now = new Date();
    const last7 = new Date(now);
    last7.setDate(last7.getDate() - 7);
    const nowKey = now.toISOString().slice(0, 10);
    const last7Key = last7.toISOString().slice(0, 10);
    const recentCount = workEntries.filter(
      (e) => e.dateKey >= last7Key && e.dateKey <= nowKey,
    ).length;
    return `${recentCount} this week`;
  }, [workEntries]);

  const projectCount = projects.length + legacyWorkspaces.length;

  // Only show top repos that aren't already represented as builder projects
  const githubRepos = useMemo(() => {
    if (!builder.githubStats?.topRepos) {
      return [];
    }
    const existingUrls = new Set(
      projects.filter((p) => p.githubRepoUrl).map((p) => p.githubRepoUrl),
    );
    return builder.githubStats.topRepos
      .filter((r) => !existingUrls.has(r.url))
      .slice(0, 4);
  }, [builder.githubStats, projects]);

  const subtitle = isNew ? (
    "Your dashboard builds itself as you connect tools."
  ) : (
    <>
      {projectCount} project{projectCount !== 1 ? "s" : ""} &middot;{" "}
      {workEntries.length} entr{workEntries.length !== 1 ? "ies" : "y"}
      {hasGithubStats && builder.githubStats
        ? ` \u00b7 ${builder.githubStats.repoCount} repos`
        : ""}
    </>
  );

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col overflow-y-auto md:overflow-hidden text-foreground selection:bg-primary/20">
      {/* ── Header ──────────────────────────────────────────── */}
      <m.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={butterTransition}
        className="shrink-0 px-5 pt-5 pb-3 md:px-6 md:pt-6"
      >
        <div className="max-w-6xl mx-auto flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight md:text-2xl">
              Hey, {displayName}
            </h1>
            <div className="mt-1 text-xs text-muted-foreground">{subtitle}</div>
          </div>
          {!isNew && <BuilderPulse workEntries={workEntries} />}
        </div>
      </m.div>

      {/* ── Bento Grid ──────────────────────────────────────── */}
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="flex-1 min-h-0 px-5 pb-5 md:px-6 md:pb-6"
      >
        <div className="max-w-6xl mx-auto h-full grid grid-cols-1 md:grid-cols-2 gap-4 md:grid-rows-[auto_1fr_auto]">
          {/* Onboarding — full width, new users only */}
          {isNew && (
            <m.div variants={staggerItem} className="md:col-span-2">
              <OnboardingChecklist
                hasGithub={hasGithub}
                hasProject={projects.length > 0}
                hasWorkspace={legacyWorkspaces.length > 0}
              />
            </m.div>
          )}

          {/* Stats row — full width */}
          {!isNew && (
            <m.div
              variants={staggerItem}
              className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3"
            >
              <StatCard
                label="Projects"
                value={projectCount}
                detail={
                  githubRepos.length > 0
                    ? `+ ${githubRepos.length} from GitHub`
                    : undefined
                }
              />
              <StatCard
                label="Work Entries"
                value={workEntries.length}
                detail={workEntryDetail}
              />
              <StatCard label="Vouches" value={vouches.length} />
            </m.div>
          )}

          {/* GitHub — left column, main row */}
          <m.div variants={staggerItem} className="min-h-0">
            {hasGithubStats && builder.githubStats ? (
              <GitHubSection
                stats={builder.githubStats}
                username={builder.githubUsername!}
              />
            ) : hasGithub ? (
              <div className="rounded-xl border border-border bg-card p-4 h-full">
                <div className="flex items-center gap-2">
                  <IconBrandGithub size={16} className="text-primary" />
                  <p className="text-sm font-semibold text-foreground">
                    GitHub connected as @{builder.githubUsername}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Syncing your activity data... Refresh in a moment.
                </p>
              </div>
            ) : (
              <ConnectGitHubCard />
            )}
          </m.div>

          {/* Projects — right column, main row */}
          <m.div
            variants={staggerItem}
            className="min-h-0 overflow-y-auto rounded-xl"
          >
            {showImportPicker && hasGithub ? (
              <GitHubImportPicker
                onClose={() => setShowImportPicker(false)}
                onImported={(imported) => {
                  setShowImportPicker(false);
                  onProjectsUpdated?.(imported);
                }}
              />
            ) : (
              <ProjectsSection
                projects={projects}
                legacyWorkspaces={legacyWorkspaces}
                githubRepos={githubRepos}
                workEntries={workEntries}
              />
            )}
          </m.div>

          {/* Recent Activity — left bottom */}
          <m.div variants={staggerItem}>
            <RecentActivityStrip
              workEntries={workEntries}
              projects={projects}
            />
          </m.div>

          {/* Cohort + Orgs — right bottom */}
          <m.div variants={staggerItem} className="space-y-3">
            {/* Cohort join / pod link */}
            <CohortJoinCard builder={builder} />

            {/* Organizations */}
            {organizations.length > 0 &&
              organizations.map((org) => (
                <Link
                  key={org.id}
                  href={`/org/${org.slug}`}
                  className="block rounded-lg border border-border bg-card p-3 hover:border-primary/30 transition-all no-underline"
                >
                  <p className="text-xs font-semibold text-foreground">
                    {org.name}
                  </p>
                  <p className="text-[10px] text-primary mt-0.5">
                    View org dashboard &rarr;
                  </p>
                </Link>
              ))}
          </m.div>
        </div>
      </m.div>
    </div>
  );
}
