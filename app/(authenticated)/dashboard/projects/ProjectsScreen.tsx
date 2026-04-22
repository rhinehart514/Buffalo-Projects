"use client";

import {
  IconActivity,
  IconBell,
  IconChevronDown,
  IconFolder,
  IconLayersIntersect,
  IconPlus,
  IconSearch,
  IconUsers,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";

// ── Types ───────────────────────────────────────────────────────────

type TabKey = "all" | "cohort" | "archived";
type FilterKey = "all" | "inprogress" | "completed" | "featured";

type ProjectStatus =
  | "inprogress"
  | "completed"
  | "featured"
  | "cohort"
  | "archived";

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All Projects" },
  { key: "cohort", label: "Cohort Projects" },
  { key: "archived", label: "Archived" },
];

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "inprogress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "featured", label: "Featured" },
];

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

// ── Demo projects (for unauthenticated / empty state) ───────────────

type DemoProject = Partial<Project> & {
  id: string;
  title: string;
  description: string;
  accent: [string, string];
  status: ProjectStatus;
  commits: string;
  secondary: string;
  delta?: string;
};

const DEMO_PROJECTS: DemoProject[] = [
  {
    id: "d1",
    title: "Prediction Engine",
    description: "ML-powered forecasting tool for early-stage startups",
    accent: ["#3B82F6", "#60A5FA"],
    status: "inprogress",
    commits: "142 COMMITS",
    secondary: "47 USERS",
    delta: "+8 this week",
  },
  {
    id: "d2",
    title: "CampusConnect",
    description:
      "Student social platform with event discovery and study groups",
    accent: ["#F59E0B", "#FBBF24"],
    status: "featured",
    commits: "218 COMMITS",
    secondary: "1.2K STUDENTS",
    delta: "+34 this week",
  },
  {
    id: "d3",
    title: "DevPortfolio",
    description: "Auto-generated portfolio site from GitHub and project data",
    accent: ["#6366F1", "#818CF8"],
    status: "archived",
    commits: "58 COMMITS",
    secondary: "120 STARS",
    delta: "Archived 3mo ago",
  },
  {
    id: "d4",
    title: "EcoTrack",
    description: "Carbon footprint tracker with gamified sustainability goals",
    accent: ["#10B981", "#34D399"],
    status: "inprogress",
    commits: "86 COMMITS",
    secondary: "3.2K TREES",
    delta: "+12 this week",
  },
  {
    id: "d5",
    title: "StudyBuddy AI",
    description: "AI-powered tutor chatbot with adaptive learning paths",
    accent: ["#8B5CF6", "#A78BFA"],
    status: "completed",
    commits: "312 COMMITS",
    secondary: "2.8K USERS",
    delta: "v1.4 shipped",
  },
  {
    id: "d6",
    title: "HealthPulse",
    description: "Wellness dashboard tracking sleep, activity, and mindfulness",
    accent: ["#EC4899", "#F472B6"],
    status: "cohort",
    commits: "94 COMMITS",
    secondary: "89% RETENTION",
    delta: "+23 this week",
  },
];

// ── Helpers ─────────────────────────────────────────────────────────

const STATUS_META: Record<
  ProjectStatus,
  { label: string; color: string; bg: string; border?: string }
> = {
  inprogress: {
    label: "In Progress",
    color: "#F59E0B",
    bg: "#F59E0B1A",
  },
  completed: {
    label: "Completed",
    color: "#5CB85C",
    bg: "#5CB85C1A",
  },
  featured: {
    label: "Featured",
    color: "#5CB85C",
    bg: "#5CB85C1A",
  },
  cohort: {
    label: "Cohort",
    color: "#3B82F6",
    bg: "#3B82F61A",
  },
  archived: {
    label: "Archived",
    color: "#8B8FA5",
    bg: "#FFFFFF08",
    border: "#FFFFFF14",
  },
};

function projectAccent(id: string): [string, string] {
  const palette: [string, string][] = [
    ["#3B82F6", "#60A5FA"],
    ["#F59E0B", "#FBBF24"],
    ["#10B981", "#34D399"],
    ["#8B5CF6", "#A78BFA"],
    ["#EC4899", "#F472B6"],
    ["#6366F1", "#818CF8"],
  ];
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length] ?? palette[0]!;
}

function statusFromProject(p: Project): ProjectStatus {
  if (p.privacy === "public") {
    return "featured";
  }
  if (p.privacy === "private") {
    return "archived";
  }
  return "inprogress";
}

// ── Stat Card ───────────────────────────────────────────────────────

function StatTile({
  icon: Icon,
  value,
  label,
  change,
  delay,
}: {
  icon: typeof IconFolder;
  value: string;
  label: string;
  change?: string;
  delay: number;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...ANIMATIONS.transition.butter, delay }}
      className="flex-1 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-5 backdrop-blur-[32px]"
    >
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} className="text-[#3B82F6]" />
        <span className="text-[10px] font-medium tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
          {label}
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[28px] font-bold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
          {value}
        </span>
        {change && (
          <span className="text-[11px] font-semibold text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
            {change}
          </span>
        )}
      </div>
    </m.div>
  );
}

// ── Project Card ────────────────────────────────────────────────────

type CardProject = {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  accent: [string, string];
  commits: string;
  secondary: string;
  delta?: string;
  dimmed?: boolean;
};

function BuffaloProjectCard({
  project,
  index,
}: {
  project: CardProject;
  index: number;
}) {
  const status = STATUS_META[project.status];

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        ...ANIMATIONS.transition.butter,
        delay: 0.08 + index * 0.03,
      }}
      className={project.dimmed ? "opacity-70" : ""}
    >
      <Link
        href={`/dashboard/projects/${project.id}`}
        className="block no-underline group"
      >
        <div className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-5 backdrop-blur-[32px] transition-colors hover:border-[#FFFFFF20] hover:bg-[#FFFFFF09]">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-8 w-8 rounded-full shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${project.accent[0]} 0%, ${project.accent[1]} 100%)`,
                }}
              />
              <h3 className="text-[17px] font-semibold text-[#EAEDF3] truncate font-[family-name:var(--font-geist)] group-hover:text-white transition-colors">
                {project.title}
              </h3>
            </div>
            <span
              className="inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-medium shrink-0"
              style={{
                color: status.color,
                background: status.bg,
                border: status.border
                  ? `1px solid ${status.border}`
                  : undefined,
              }}
            >
              {status.label}
            </span>
          </div>

          {/* Description */}
          <p className="text-sm leading-[1.5] text-[#8B8FA5] mb-4 line-clamp-2">
            {project.description}
          </p>

          {/* Stats row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <span className="text-[10px] font-medium tracking-[0.15em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                {project.commits}
              </span>
              <span className="text-[10px] font-medium tracking-[0.15em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                {project.secondary}
              </span>
            </div>
            {project.delta && (
              <div className="flex items-center gap-1.5">
                {project.status !== "archived" && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
                )}
                <span
                  className={`text-[10px] font-medium tracking-[0.1em] font-[family-name:var(--font-geist-mono)] ${
                    project.status === "archived"
                      ? "text-[#5C6078]"
                      : "text-[#3B82F6]"
                  }`}
                >
                  {project.delta}
                </span>
              </div>
            )}
          </div>
        </div>
      </Link>
    </m.div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function ProjectsScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (authLoading || !user) {
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/builder/projects", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { projects: Project[] };
          setProjects(data.projects ?? []);
        }
      } catch {
        toast.error("Failed to load projects.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, authLoading]);

  // Map real projects into card-ready shape, fall back to demo.
  const cards: CardProject[] = useMemo(() => {
    if (projects.length === 0) {
      return DEMO_PROJECTS.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        status: p.status,
        accent: p.accent,
        commits: p.commits,
        secondary: p.secondary,
        delta: p.delta,
        dimmed: p.status === "archived",
      }));
    }

    return projects.map((p) => {
      const status = statusFromProject(p);
      return {
        id: p.id,
        title: p.title,
        description: p.description || "No description yet",
        status,
        accent: projectAccent(p.id),
        commits: p.metricLabel ? p.metricLabel.toUpperCase() : "— COMMITS",
        secondary: p.metricValue ? p.metricValue.toUpperCase() : "— USERS",
        delta: p.lastActiveAt
          ? (() => {
              const diff = Date.now() - new Date(p.lastActiveAt).getTime();
              const hours = Math.floor(diff / (1000 * 60 * 60));
              if (hours < 1) {
                return "just now";
              }
              if (hours < 24) {
                return `${hours}h ago`;
              }
              const days = Math.floor(hours / 24);
              if (days < 7) {
                return `${days}d ago`;
              }
              if (days < 30) {
                return `${Math.floor(days / 7)}w ago`;
              }
              return `${Math.floor(days / 30)}mo ago`;
            })()
          : undefined,
        dimmed: status === "archived",
      };
    });
  }, [projects]);

  // Tab filter
  const tabFiltered = useMemo(() => {
    switch (activeTab) {
      case "cohort":
        return cards.filter(
          (c) => c.status === "cohort" || c.status === "featured",
        );
      case "archived":
        return cards.filter((c) => c.status === "archived");
      case "all":
      default:
        return cards;
    }
  }, [cards, activeTab]);

  // Filter pill
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabFiltered.filter((c) => {
      if (filter !== "all") {
        if (filter === "inprogress" && c.status !== "inprogress") {
          return false;
        }
        if (filter === "completed" && c.status !== "completed") {
          return false;
        }
        if (filter === "featured" && c.status !== "featured") {
          return false;
        }
      }
      if (!q) {
        return true;
      }
      return (
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [tabFiltered, filter, search]);

  // Stats (use full card list so they feel stable as filters change)
  const totalCount = cards.length;
  const activeCount = cards.filter(
    (c) =>
      c.status === "inprogress" ||
      c.status === "featured" ||
      c.status === "cohort",
  ).length;
  const cohortCount =
    cards.filter((c) => c.status === "cohort" || c.status === "featured")
      .length || 4;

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

      <div className="relative z-10 px-12 py-10 pl-24">
        {/* ── Header: search + submit + bell + avatar ─────────────── */}
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ANIMATIONS.transition.butter}
          className="mb-6 flex items-center justify-between gap-4"
        >
          <div className="flex h-11 w-[480px] items-center gap-2.5 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 backdrop-blur-[24px]">
            <IconSearch size={18} className="text-[#5C6078]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects, milestones, tags..."
              className="flex-1 bg-transparent text-[15px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none font-[family-name:var(--font-geist)]"
            />
            <span className="inline-flex h-6 items-center justify-center rounded-md border border-[#FFFFFF14] bg-[#FFFFFF0A] px-2 text-[11px] font-medium text-[#5C6078] font-[family-name:var(--font-geist)]">
              ⌘K
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/projects/new"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3B82F6] px-5 text-sm font-medium text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]"
            >
              <IconPlus size={16} />
              New Project
            </Link>
            <button
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06]"
              aria-label="Notifications"
            >
              <IconBell size={18} className="text-[#8B8FA5]" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#3B82F6]" />
            </button>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-[#FFFFFF14]" />
              <IconChevronDown size={14} className="text-[#8B8FA5]" />
            </div>
          </div>
        </m.div>

        {/* ── Title section ───────────────────────────────────────── */}
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.04 }}
          className="mb-6 flex items-end justify-between gap-6"
        >
          <div className="flex flex-col gap-3.5">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#3B82F630] bg-[#3B82F61F] px-3.5 py-1.5 shadow-[0_0_24px_rgba(59,130,246,0.15)]">
              <IconFolder size={12} className="text-[#3B82F6]" />
              <span className="text-[11px] font-semibold tracking-[0.2em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
                COHORT 4 · SPRING 2026
              </span>
            </span>
            <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
              My Projects
            </h1>
            <p className="text-[15px] leading-[1.5] text-[#8B8FA5]">
              Everything you&apos;re building — public, private, and in
              progress.
            </p>
          </div>
        </m.div>

        {/* ── Stats row ───────────────────────────────────────────── */}
        <div className="mb-6 flex gap-4">
          <StatTile
            icon={IconLayersIntersect}
            label="TOTAL PROJECTS"
            value={String(totalCount)}
            delay={0.06}
          />
          <StatTile
            icon={IconActivity}
            label="ACTIVE"
            value={String(activeCount)}
            change="+1"
            delay={0.08}
          />
          <StatTile
            icon={IconUsers}
            label="COHORT CONTRIBUTIONS"
            value={String(cohortCount)}
            delay={0.1}
          />
        </div>

        {/* ── Tabs ────────────────────────────────────────────────── */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.12 }}
          className="mb-4 flex items-center gap-1"
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`h-9 rounded-xl px-4 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? "bg-[#FFFFFF0A] text-[#EAEDF3]"
                  : "text-[#5C6078] hover:text-[#8B8FA5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </m.div>

        {/* ── Filter pills ───────────────────────────────────────── */}
        <div className="mb-6 flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const isActive = filter === f.key;
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`inline-flex h-9 items-center rounded-full px-4 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-[#3B82F6] text-white shadow-[0_0_8px_rgba(59,130,246,0.4)]"
                    : "border border-[#FFFFFF14] bg-[#FFFFFF06] text-[#8B8FA5] hover:text-[#EAEDF3]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* ── Project Grid ────────────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl animate-pulse bg-[#FFFFFF06]"
              />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-3 gap-5">
            {filtered.map((project, i) => (
              <BuffaloProjectCard
                key={project.id}
                project={project}
                index={i}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] py-12 text-center backdrop-blur-[32px]">
            <p className="text-sm text-[#8B8FA5]">
              No projects match your filter.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
