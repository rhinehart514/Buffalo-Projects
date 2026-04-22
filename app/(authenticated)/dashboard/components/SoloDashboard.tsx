"use client";

import {
  IconAlertCircle,
  IconBadge,
  IconBell,
  IconCalendar,
  IconChevronDown,
  IconChevronRight,
  IconCircleCheck,
  IconFolderCode,
  IconGitPullRequest,
  IconMessageCircle,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSparkles,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { m, AnimatePresence } from "framer-motion";
import Link from "next/link";
import type React from "react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import { GitHubImportPicker } from "./GitHubImportPicker";

import { Button, GlassCard, VouchCard } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
import type {
  Builder,
  Opportunity,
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
  justConnectedGithub?: boolean;
  onProjectsUpdated?: (projects: Project[]) => void;
}

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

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
      className="space-y-3 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-5"
    >
      <p className="text-sm font-medium text-[#EAEDF3]">New Project</p>
      <div className="space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Project name"
          autoFocus
          className="h-11 w-full rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[#3B82F640]"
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
          className="w-full resize-none rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 py-3 text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[#3B82F640]"
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 py-1.5 text-xs text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
        >
          Cancel
        </button>
        <button
          onClick={() => void handleCreate()}
          disabled={!title.trim() || submitting}
          className="rounded-xl bg-[#3B82F6] px-4 py-1.5 text-xs font-medium text-white disabled:opacity-30"
        >
          {submitting ? "Creating..." : "Create"}
        </button>
      </div>
    </m.div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────

function formatRelativeTime(dateKey: string): string {
  const d = new Date(dateKey);
  if (isNaN(d.getTime())) {
    return dateKey;
  }
  const diff = Date.now() - d.getTime();
  const hours = Math.round(diff / (1000 * 60 * 60));
  const days = Math.round(diff / (1000 * 60 * 60 * 24));
  if (hours < 1) {
    return "just now";
  }
  if (hours < 24) {
    return `${hours}h ago`;
  }
  if (days === 1) {
    return "yesterday";
  }
  if (days < 7) {
    return `${days}d ago`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function privacyLabel(p: Project["privacy"]): {
  label: string;
  color: string;
} {
  if (p === "public") {
    return { label: "Public", color: "#5CB85C" };
  }
  if (p === "link") {
    return { label: "Link", color: "#3B82F6" };
  }
  if (p === "private") {
    return { label: "Private", color: "#F59E0B" };
  }
  return { label: "Encrypted", color: "#A78BFA" };
}

// ── Main Dashboard ──────────────────────────────────────────────────

export function SoloDashboard({
  builder,
  displayName,
  projects = [],
  vouches = [],
  workEntries = [],
  opportunities = [],
  justConnectedGithub = false,
  onProjectsUpdated,
}: SoloDashboardProps) {
  const hasGithub = !!builder.githubUsername;
  const [showImportPicker, setShowImportPicker] = useState(
    justConnectedGithub && hasGithub,
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [localProjects, setLocalProjects] = useState<Project[]>([]);
  const [localEntries] = useState<WorkEntry[]>([]);
  const [search, setSearch] = useState("");
  const [dismissNudge, setDismissNudge] = useState(false);

  const allProjects = useMemo(
    () => [...projects, ...localProjects],
    [projects, localProjects],
  );
  const allEntries = useMemo(
    () => [...localEntries, ...workEntries],
    [workEntries, localEntries],
  );

  const vouchCount = vouches.length;
  const newOpportunityCount = useMemo(() => {
    const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - SEVEN_DAYS;
    return opportunities.filter((o) => {
      const t =
        o.createdAt instanceof Date
          ? o.createdAt.getTime()
          : new Date(o.createdAt as unknown as string).getTime();
      return !isNaN(t) && t >= cutoff;
    }).length;
  }, [opportunities]);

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

  const recentEntries = useMemo(() => allEntries.slice(0, 5), [allEntries]);

  // "Last work" — if no entries in 2+ days, show nudge
  const shouldShowNudge = useMemo(() => {
    if (dismissNudge) {
      return false;
    }
    if (allEntries.length === 0) {
      return true;
    }
    const latest = allEntries[0];
    if (!latest?.dateKey) {
      return true;
    }
    const latestDate = new Date(latest.dateKey);
    if (isNaN(latestDate.getTime())) {
      return false;
    }
    const daysSince = Math.floor(
      (Date.now() - latestDate.getTime()) / (1000 * 60 * 60 * 24),
    );
    return daysSince >= 2;
  }, [allEntries, dismissNudge]);

  const firstName = displayName.split(" ")[0] || displayName;
  const activityCountLabel = `${allProjects.length} active project${
    allProjects.length === 1 ? "" : "s"
  }  •  ${newOpportunityCount} new opportunit${
    newOpportunityCount === 1 ? "y" : "ies"
  }`;

  // "Today's focus" actionable items derived from data
  const focusItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      Icon: typeof IconGitPullRequest;
    }> = [];

    // Project without description
    const untitledProject = allProjects.find(
      (p) => !p.description || p.description.trim().length === 0,
    );
    if (untitledProject) {
      items.push({
        id: `desc-${untitledProject.id}`,
        title: `Add description to ${untitledProject.title}`,
        subtitle: "Projects without context don't get discovered",
        Icon: IconFolderCode,
      });
    }

    // Urgent opportunity
    const urgent = sortedOpportunities.find((o) => {
      if (!o.deadline) {
        return false;
      }
      const days = Math.ceil(
        (new Date(o.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );
      return days >= 0 && days <= 3;
    });
    if (urgent) {
      items.push({
        id: `opp-${urgent.id}`,
        title: `Apply: ${urgent.title}`,
        subtitle: `${urgent.organization} · closing soon`,
        Icon: IconAlertCircle,
      });
    }

    // Connect GitHub
    if (!hasGithub) {
      items.push({
        id: "connect-github",
        title: "Connect GitHub",
        subtitle: "Auto-capture your work as you ship",
        Icon: IconGitPullRequest,
      });
    }

    // Log work
    if (shouldShowNudge) {
      items.push({
        id: "log-work",
        title: "Log what you shipped today",
        subtitle: "Keep your streak alive",
        Icon: IconUpload,
      });
    }

    // Pad with defaults if empty
    if (items.length === 0) {
      items.push(
        {
          id: "pf-1",
          title: "Review pull request — auth refactor",
          subtitle: "Awaiting your review",
          Icon: IconGitPullRequest,
        },
        {
          id: "pf-2",
          title: "Reply to Sarah about the API contract",
          subtitle: "Last message 2d ago",
          Icon: IconMessageCircle,
        },
        {
          id: "pf-3",
          title: "Confirm Thursday's portfolio review",
          subtitle: "Sarah K. invited you",
          Icon: IconCalendar,
        },
      );
    }

    return items.slice(0, 4);
  }, [allProjects, sortedOpportunities, hasGithub, shouldShowNudge]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: GRADIENT_BG }}
      />

      {/* Glows */}
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-50"
        style={{
          left: 20,
          top: 60,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute h-[500px] w-[700px] rounded-full opacity-40"
        style={{
          left: 500,
          top: 20,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-35"
        style={{
          left: 600,
          top: 450,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.07) 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 px-12 py-10 pl-24">
        {/* Top bar: search + submit + bell + avatar */}
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ANIMATIONS.transition.butter}
          className="mb-8 flex items-center justify-between gap-4"
        >
          <div className="flex h-11 w-[480px] items-center gap-2.5 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 backdrop-blur-[24px]">
            <IconSearch size={18} className="text-[#5C6078]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects, opportunities, people..."
              className="flex-1 bg-transparent text-[15px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none font-[family-name:var(--font-geist)]"
            />
            <span className="inline-flex h-6 items-center justify-center rounded-md border border-[#FFFFFF14] bg-[#FFFFFF0A] px-2 text-[11px] font-medium text-[#5C6078] font-[family-name:var(--font-geist)]">
              ⌘K
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreateForm(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3B82F6] px-5 text-sm font-medium text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]"
            >
              <IconPlus size={16} />
              Log work
            </button>
            <button
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06]"
              aria-label="Notifications"
            >
              <IconBell size={18} className="text-[#8B8FA5]" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#3B82F6]" />
            </button>
            <Link
              href="/dashboard/settings"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06]"
              aria-label="Settings"
            >
              <IconSettings size={18} className="text-[#8B8FA5]" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-[#FFFFFF14]" />
              <IconChevronDown size={14} className="text-[#8B8FA5]" />
            </div>
          </div>
        </m.div>

        {/* Hero greeting */}
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.04 }}
          className="mb-6 flex flex-col gap-2"
        >
          <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Welcome back, {firstName}
          </h1>
          <p className="text-[14px] text-[#8B8FA5]">{activityCountLabel}</p>
        </m.div>

        {/* Nudge banner */}
        <AnimatePresence>
          {shouldShowNudge && (
            <m.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={ANIMATIONS.transition.butter}
              className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-[#F59E0B30] bg-[#F59E0B0F] px-5 py-3.5 backdrop-blur-[32px]"
            >
              <div className="flex items-center gap-3">
                <IconAlertCircle size={18} className="text-[#F59E0B]" />
                <p className="text-[13px] text-[#EAEDF3]">
                  You haven&apos;t logged work in 2 days — keep your streak
                  alive
                </p>
              </div>
              <button
                onClick={() => setDismissNudge(true)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF08] hover:text-[#EAEDF3]"
                aria-label="Dismiss"
              >
                <IconX size={14} />
              </button>
            </m.div>
          )}
        </AnimatePresence>

        {/* KPI row */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.06 }}
          className="mb-6 grid grid-cols-3 gap-4"
        >
          <KpiCard
            icon={<IconFolderCode size={16} />}
            label="Active projects"
            value={allProjects.length}
            delta={allProjects.length > 0 ? "+1" : undefined}
          />
          <KpiCard
            icon={<IconBadge size={16} />}
            label="Vouches received"
            value={vouchCount}
            delta={vouchCount > 0 ? `+${Math.min(vouchCount, 3)}` : undefined}
          />
          <KpiCard
            icon={<IconSparkles size={16} />}
            label="Opportunities matched"
            value={opportunities.length}
            delta={
              newOpportunityCount > 0 ? `+${newOpportunityCount}` : undefined
            }
          />
        </m.div>

        {/* Body: two-column layout */}
        <div className="grid grid-cols-[1fr_340px] gap-6">
          {/* Left column */}
          <div className="flex flex-col gap-6">
            {/* Today's focus */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.08 }}
            >
              <GlassCard variant="default" size="lg" animated={false}>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Today&apos;s focus
                  </h2>
                  <span className="text-[13px] text-[#5C6078]">
                    {focusItems.length} item
                    {focusItems.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="flex flex-col">
                  {focusItems.map((item) => (
                    <button
                      key={item.id}
                      className="group flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[#FFFFFF05]"
                    >
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border border-[#FFFFFF20] transition-colors group-hover:border-[#3B82F6]">
                        <item.Icon
                          size={11}
                          className="text-[#5C6078] opacity-0 transition-opacity group-hover:opacity-100"
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-[#EAEDF3]">
                          {item.title}
                        </span>
                        <span className="truncate text-xs text-[#5C6078]">
                          {item.subtitle}
                        </span>
                      </div>
                      <IconChevronRight
                        size={16}
                        className="shrink-0 text-[#5C6078] opacity-0 transition-opacity group-hover:opacity-100"
                      />
                    </button>
                  ))}
                </div>
              </GlassCard>
            </m.div>

            {/* Momentum */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
            >
              <GlassCard variant="default" size="lg" animated={false}>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Momentum
                  </h2>
                  <span className="text-[13px] text-[#5C6078]">
                    Last 7 days
                  </span>
                </div>
                <div className="flex flex-col">
                  {recentEntries.length > 0 ? (
                    recentEntries.map((entry, i) => (
                      <MomentumRow
                        key={entry.id}
                        accent={
                          i === 1 ? "primary" : i === 3 ? "warning" : "default"
                        }
                        title={entry.title}
                        time={formatRelativeTime(entry.dateKey)}
                      />
                    ))
                  ) : (
                    <>
                      <MomentumRow
                        accent="default"
                        title="Welcome to your dashboard"
                        time="just now"
                      />
                      <MomentumRow
                        accent="primary"
                        title="Log your first piece of work to kick things off"
                        time="pending"
                      />
                    </>
                  )}
                </div>
              </GlassCard>
            </m.div>

            {/* Projects in progress */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.12 }}
              className="flex flex-col gap-4"
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[18px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Projects in progress
                </h2>
                <Link
                  href="/dashboard/projects"
                  className="text-[13px] font-medium text-[#3B82F6] transition-colors hover:text-[#60A5FA]"
                >
                  View all
                </Link>
              </div>
              <div className="flex flex-col gap-3">
                {allProjects.length > 0 ? (
                  allProjects
                    .slice(0, 3)
                    .map((project) => (
                      <ProjectCard key={project.id} project={project} />
                    ))
                ) : (
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[#FFFFFF14] bg-[#FFFFFF04] py-8 text-sm text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF06] hover:text-[#EAEDF3]"
                  >
                    <IconPlus size={16} />
                    Add your first project
                  </button>
                )}
              </div>
            </m.div>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-6">
            {/* Session / upcoming */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.08 }}
            >
              <GlassCard variant="session" size="lg" animated={false}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#3B82F6]">
                    Upcoming
                  </span>
                  <span className="text-[11px] text-[#5C6078]">
                    Tue, Apr 22 · 4:00 PM
                  </span>
                </div>
                <h3 className="mb-2 text-[17px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Portfolio Review Workshop
                </h3>
                <p className="mb-4 text-[13px] leading-[1.5] text-[#8B8FA5]">
                  Get feedback on your portfolio from industry mentors and
                  fellow cohort members.
                </p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-[#FFFFFF14]" />
                    <span className="text-xs text-[#8B8FA5]">Sarah K.</span>
                  </div>
                  <Button variant="primary" size="sm">
                    Join
                  </Button>
                </div>
              </GlassCard>
            </m.div>

            {/* Opportunities for you */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
            >
              <GlassCard variant="default" size="lg" animated={false}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Opportunities for you
                  </h3>
                  {newOpportunityCount > 0 && (
                    <span className="text-[12px] font-medium text-[#3B82F6]">
                      {newOpportunityCount} new
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  {sortedOpportunities.length > 0 ? (
                    sortedOpportunities
                      .slice(0, 3)
                      .map((opp) => (
                        <OpportunityMiniRow
                          key={opp.id}
                          title={opp.title}
                          subtitle={opp.organization}
                          href={opp.link || "/dashboard/opportunities"}
                        />
                      ))
                  ) : (
                    <>
                      <OpportunityMiniRow
                        title="Senior Frontend Engineer"
                        subtitle="Acme Corp · Remote · $150–190k"
                        href="/dashboard/opportunities"
                      />
                      <OpportunityMiniRow
                        title="Founding Engineer"
                        subtitle="Northwind · NYC · Equity"
                        href="/dashboard/opportunities"
                      />
                      <OpportunityMiniRow
                        title="Design Engineer"
                        subtitle="Linear · Remote · $180–220k"
                        href="/dashboard/opportunities"
                      />
                    </>
                  )}
                </div>
              </GlassCard>
            </m.div>

            {/* Recent vouches */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.12 }}
            >
              <GlassCard variant="default" size="lg" animated={false}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Recent vouches
                  </h3>
                  <span className="text-[12px] text-[#5C6078]">
                    {vouchCount || "0"} total
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {vouches.length > 0 ? (
                    vouches
                      .slice(0, 3)
                      .map((v) => (
                        <VouchCard
                          key={v.id}
                          quote={v.text ?? ""}
                          author={v.authorName ?? "Anonymous"}
                          role={v.authorRole ?? undefined}
                          animated={false}
                          size="md"
                        />
                      ))
                  ) : (
                    <>
                      <VouchCard
                        quote="Marcus shipped the MVP in 3 weeks flat. Real deal builder."
                        author="Sarah Kim"
                        role="Cohort 11"
                        animated={false}
                        size="md"
                      />
                      <VouchCard
                        quote="Best PR reviewer I've worked with — sharp, fast, kind."
                        author="David Lee"
                        role="OpenEdu Platform"
                        animated={false}
                        size="md"
                      />
                    </>
                  )}
                </div>
              </GlassCard>
            </m.div>
          </div>
        </div>

        {/* GitHub Import Picker */}
        {showImportPicker && hasGithub && (
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6"
          >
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

        <AnimatePresence>
          {showCreateForm && (
            <div className="mt-6 max-w-lg">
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
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────

function KpiCard({
  icon,
  label,
  value,
  delta,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  delta?: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[#FFFFFF0C] bg-[#FFFFFF06] p-5 backdrop-blur-[32px] shadow-[0_4px_24px_rgba(0,0,0,0.08)]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3B82F61F] text-[#3B82F6]">
        {icon}
      </div>
      <div className="flex flex-1 items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[28px] font-bold leading-none text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            {value}
          </span>
          <span className="text-[12px] text-[#8B8FA5]">{label}</span>
        </div>
        {delta && (
          <span className="text-[11px] font-semibold text-[#5CB85C]">
            {delta}
          </span>
        )}
      </div>
    </div>
  );
}

function MomentumRow({
  accent = "default",
  title,
  time,
}: {
  accent?: "default" | "primary" | "warning";
  title: string;
  time: string;
}) {
  const borderColor =
    accent === "primary"
      ? "#3B82F6"
      : accent === "warning"
        ? "#F59E0B"
        : "transparent";
  const dotColor =
    accent === "primary"
      ? "#3B82F6"
      : accent === "warning"
        ? "#F59E0B"
        : "#5CB85C";

  return (
    <div
      className="flex items-center gap-3 border-l-2 py-3 pl-4"
      style={{ borderColor }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: dotColor }}
      />
      <p className="flex-1 truncate text-[14px] text-[#EAEDF3]">{title}</p>
      <span className="shrink-0 text-[12px] text-[#5C6078]">{time}</span>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const { label, color } = privacyLabel(project.privacy);
  const updatedRelative = (() => {
    try {
      const d =
        project.lastActiveAt instanceof Date
          ? project.lastActiveAt
          : new Date(project.lastActiveAt as unknown as string);
      const hours = Math.round((Date.now() - d.getTime()) / (1000 * 60 * 60));
      if (hours < 24) {
        return `Updated ${hours}h ago`;
      }
      const days = Math.round(hours / 24);
      if (days === 1) {
        return "Updated 1d ago";
      }
      return `Updated ${days}d ago`;
    } catch {
      return "Recently updated";
    }
  })();

  return (
    <Link
      href={`/dashboard/projects/${project.id}`}
      className="group block rounded-2xl border border-[#FFFFFF0C] bg-[#FFFFFF06] p-5 backdrop-blur-[32px] transition-colors hover:bg-[#FFFFFF08]"
    >
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="truncate text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
          {project.title}
        </h3>
        <span className="shrink-0 text-[11px] font-medium" style={{ color }}>
          {label}
        </span>
      </div>
      {project.description && (
        <p className="mb-3 line-clamp-2 text-[13px] leading-[1.5] text-[#8B8FA5]">
          {project.description}
        </p>
      )}
      <div className="flex items-center gap-3 text-[11px] text-[#5C6078]">
        {project.evidenceBindings?.githubRepo && (
          <span className="inline-flex items-center gap-1">
            <IconFolderCode size={11} />
            Connected
          </span>
        )}
        <span>{updatedRelative}</span>
      </div>
    </Link>
  );
}

function OpportunityMiniRow({
  title,
  subtitle,
  href,
}: {
  title: string;
  subtitle: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded-[14px] border border-[#FFFFFF08] bg-[#FFFFFF05] p-3.5 transition-colors hover:bg-[#FFFFFF08]"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[14px] font-medium text-[#EAEDF3]">
          {title}
        </span>
        <span className="truncate text-[12px] text-[#5C6078]">{subtitle}</span>
      </div>
      <span className="inline-flex h-[30px] shrink-0 items-center rounded-full bg-[#3B82F6] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#60A5FA]">
        Apply
      </span>
    </Link>
  );
}

// Silence unused import warning for IconCircleCheck (reserved for future use)
void IconCircleCheck;
