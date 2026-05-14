"use client";

import {
  Activity,
  AlertTriangle,
  BookOpen,
  Briefcase,
  FolderPlus,
  GitCommit,
  MessageSquare,
  PenLine,
  Plus,
  Send,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";

import type {
  Builder,
  Opportunity,
  Project,
  Vouch,
  WeeklyMilestone,
  WorkEntry,
} from "@/types/accelerator";

// ── Props ────────────────────────────────────────────────────────────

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

// ── Helpers ──────────────────────────────────────────────────────────

function relativeTime(d: Date | string | undefined | null): string {
  if (!d) {
    return "just now";
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    return "recently";
  }
  const diff = Date.now() - date.getTime();
  const min = Math.floor(diff / 60000);
  const hr = Math.floor(diff / 3600000);
  const day = Math.floor(diff / 86400000);
  if (min < 1) {
    return "just now";
  }
  if (min < 60) {
    return `${min}m ago`;
  }
  if (hr < 24) {
    return `${hr}h ago`;
  }
  if (day === 1) {
    return "yesterday";
  }
  if (day < 7) {
    return `${day} days ago`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Profile Strength ─────────────────────────────────────────────────

interface StrengthItem {
  label: string;
  done: boolean;
  weight: number;
  href: string;
}

function useProfileStrength(
  builder: Builder,
  projects: Project[],
  workEntries: WorkEntry[],
  vouches: Vouch[],
): { score: number; items: StrengthItem[] } {
  return useMemo(() => {
    const items: StrengthItem[] = [
      {
        label: "Add a bio",
        done: !!builder.bio,
        weight: 20,
        href: `/b/${builder.handle}/edit`,
      },
      {
        label: "Upload a photo",
        done: !!builder.avatarUrl,
        weight: 20,
        href: `/b/${builder.handle}/edit`,
      },
      {
        label: "Add a project",
        done: projects.length > 0,
        weight: 20,
        href: "/dashboard/projects/new",
      },
      {
        label: "Log work",
        done: workEntries.length > 0,
        weight: 20,
        href: "/dashboard/log",
      },
      {
        label: "Receive a vouch",
        done: vouches.length > 0,
        weight: 20,
        href: `/b/${builder.handle}/edit`,
      },
    ];
    const score = items.reduce(
      (acc, item) => acc + (item.done ? item.weight : 0),
      0,
    );
    return { score, items };
  }, [builder, projects, workEntries, vouches]);
}

// ── Activity Feed ─────────────────────────────────────────────────────

type FeedEntry = {
  id: string;
  Icon: LucideIcon;
  text: string;
  sub?: string;
  time: string;
  ts: number;
};

function buildFeed(args: {
  workEntries: WorkEntry[];
  vouches: Vouch[];
  projects: Project[];
  milestones: WeeklyMilestone[];
}): FeedEntry[] {
  const events: FeedEntry[] = [];

  for (const e of args.workEntries.slice(0, 15)) {
    const t =
      e.createdAt instanceof Date
        ? e.createdAt.getTime()
        : new Date(e.createdAt as unknown as string).getTime();
    if (e.source === "github_commit") {
      events.push({
        id: `we-${e.id}`,
        Icon: GitCommit,
        text: e.title || `Commit to ${e.githubData?.repoName ?? "repo"}`,
        sub: e.githubData?.repoName,
        time: relativeTime(e.createdAt),
        ts: t,
      });
    } else {
      events.push({
        id: `we-${e.id}`,
        Icon: PenLine,
        text: e.title || "Work logged",
        sub: e.annotation ?? undefined,
        time: relativeTime(e.createdAt),
        ts: t,
      });
    }
  }

  for (const v of args.vouches.slice(0, 8)) {
    const t =
      v.createdAt instanceof Date
        ? v.createdAt.getTime()
        : new Date(v.createdAt as unknown as string).getTime();
    events.push({
      id: `v-${v.id}`,
      Icon: MessageSquare,
      text: `${v.authorName ?? "Someone"} vouched for you`,
      sub: v.text
        ? `"${v.text.slice(0, 80)}${v.text.length > 80 ? "…" : ""}"`
        : undefined,
      time: relativeTime(v.createdAt),
      ts: t || 0,
    });
  }

  for (const p of args.projects.slice(0, 5)) {
    const t =
      p.createdAt instanceof Date
        ? p.createdAt.getTime()
        : new Date(p.createdAt as unknown as string).getTime();
    events.push({
      id: `p-${p.id}`,
      Icon: FolderPlus,
      text: `${p.title} added`,
      time: relativeTime(p.createdAt),
      ts: t || 0,
    });
  }

  for (const m of args.milestones.slice(0, 3)) {
    const t =
      m.submittedAt instanceof Date
        ? m.submittedAt.getTime()
        : new Date(m.submittedAt as unknown as string).getTime();
    events.push({
      id: `m-${m.id}`,
      Icon: BookOpen,
      text: `Milestone submitted — Week ${m.week}`,
      time: relativeTime(m.submittedAt),
      ts: t || 0,
    });
  }

  return events.sort((a, b) => b.ts - a.ts).slice(0, 10);
}

// ── Main ─────────────────────────────────────────────────────────────

export function SoloDashboard({
  builder,
  displayName,
  projects = [],
  vouches = [],
  workEntries = [],
  milestones = [],
}: SoloDashboardProps) {
  const firstName = displayName.split(" ")[0] || displayName;
  const { score, items: strengthItems } = useProfileStrength(
    builder,
    projects,
    workEntries,
    vouches,
  );

  // Decay warning: show if scoreDecayedAt is within the last 14 days
  const decayWarning = useMemo(() => {
    if (!builder.scoreDecayedAt) return null;
    const decayDate =
      builder.scoreDecayedAt instanceof Date
        ? builder.scoreDecayedAt
        : new Date(builder.scoreDecayedAt as unknown as string);
    const daysSinceDecay = Math.floor(
      (Date.now() - decayDate.getTime()) / 86_400_000,
    );
    if (daysSinceDecay > 14) return null;

    const lastActiveAt =
      builder.lastActiveAt instanceof Date
        ? builder.lastActiveAt
        : new Date(builder.lastActiveAt as unknown as string);
    const daysSinceActive = Math.floor(
      (Date.now() - lastActiveAt.getTime()) / 86_400_000,
    );

    return { daysSinceActive };
  }, [builder.scoreDecayedAt, builder.lastActiveAt]);

  const feed = useMemo(
    () => buildFeed({ workEntries, vouches, projects, milestones }),
    [workEntries, vouches, projects, milestones],
  );

  const recentVouches = useMemo(
    () => vouches.filter((v) => v.text).slice(0, 4),
    [vouches],
  );

  // Strength bar color
  const strengthColor =
    score >= 80 ? "#22c55e" : score >= 40 ? "#3B82F6" : "#f59e0b";

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient glows */}
      <div
        className="pointer-events-none absolute h-[600px] w-[600px] rounded-full opacity-40"
        style={{
          left: 200,
          top: 100,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-[1100px] px-8 py-8 pl-24">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Welcome back, {firstName}
          </h1>
        </div>

        {/* Main grid: 2 columns */}
        <div className="grid grid-cols-[1fr_340px] gap-6">
          {/* Left column */}
          <div className="flex flex-col gap-6">
            {/* Quick actions */}
            <div className="flex gap-3">
              <QuickAction
                href="/dashboard/log"
                icon={<PenLine size={15} strokeWidth={1.5} />}
                label="Log work"
              />
              <QuickAction
                href="/dashboard/projects/new"
                icon={<Plus size={15} strokeWidth={1.5} />}
                label="Add project"
              />
              <QuickAction
                href={`/b/${builder.handle}/edit`}
                icon={<Send size={15} strokeWidth={1.5} />}
                label="Request vouch"
              />
            </div>

            {/* Score decay warning */}
            {decayWarning && (
              <Link
                href="/dashboard/log"
                className="flex items-center gap-3 rounded-[14px] border border-[#f59e0b33] bg-[#f59e0b0a] px-4 py-3 transition-colors hover:bg-[#f59e0b14]"
              >
                <AlertTriangle
                  size={18}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#f59e0b]"
                />
                <div className="flex-1">
                  <p className="text-[13px] font-medium text-[#f59e0b]">
                    Your score dropped
                  </p>
                  <p className="text-[12px] text-[#8B8FA5]">
                    Last activity: {decayWarning.daysSinceActive} days ago
                  </p>
                </div>
                <span className="text-[12px] font-medium text-[#f59e0b]">
                  Log work →
                </span>
              </Link>
            )}

            {/* Activity feed */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]">
              <h2 className="mb-4 text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                Activity
              </h2>
              {feed.length > 0 ? (
                <ul role="list" className="flex flex-col gap-1">
                  {feed.map((event) => (
                    <li
                      key={event.id}
                      role="listitem"
                      className="flex items-start gap-3 rounded-[14px] px-4 py-3 transition-colors hover:bg-[#FFFFFF08]"
                    >
                      <event.Icon
                        size={16}
                        strokeWidth={1.5}
                        className="mt-0.5 shrink-0 text-[#5C6078]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-[#EAEDF3] truncate">
                          {event.text}
                        </p>
                        {event.sub && (
                          <p className="text-[12px] text-[#5C6078] mt-0.5 truncate">
                            {event.sub}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[12px] text-[#5C6078] mt-0.5">
                        {event.time}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-center gap-2 py-10">
                  <Activity
                    size={22}
                    strokeWidth={1.5}
                    className="text-[#5C6078]"
                  />
                  <p className="text-[13px] text-[#5C6078]">
                    Activity will appear here as you build.
                  </p>
                  <Link
                    href="/dashboard/log"
                    className="mt-1 text-[13px] font-medium text-[#3B82F6] hover:underline"
                  >
                    Log your first entry
                  </Link>
                </div>
              )}
            </div>

            {/* Recent vouches */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Vouches
                </h2>
                {vouches.length > 0 && (
                  <span className="text-[12px] text-[#5C6078]">
                    {vouches.length} received
                  </span>
                )}
              </div>
              {recentVouches.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {recentVouches.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-[14px] border border-[#FFFFFF0A] bg-[#FFFFFF05] px-4 py-3"
                    >
                      <p className="text-[13px] leading-relaxed text-[#EAEDF3] line-clamp-2">
                        &ldquo;{v.text}&rdquo;
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FFFFFF0F] text-[10px] font-semibold text-[#8B8FA5]">
                          {(v.authorName ?? "?").charAt(0).toUpperCase()}
                        </div>
                        <span className="text-[12px] text-[#8B8FA5]">
                          {v.authorName ?? "Anonymous"}
                          {v.authorRole ? ` · ${v.authorRole}` : ""}
                        </span>
                        <span className="ml-auto text-[11px] text-[#5C6078]">
                          {relativeTime(v.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-8">
                  <UserCheck
                    size={22}
                    strokeWidth={1.5}
                    className="text-[#5C6078]"
                  />
                  <p className="text-[13px] text-[#5C6078]">No vouches yet.</p>
                  <Link
                    href={`/b/${builder.handle}/edit`}
                    className="text-[13px] font-medium text-[#3B82F6] hover:underline"
                  >
                    Send your first vouch request
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-6">
            {/* Profile strength */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Profile strength
                </h2>
                <span
                  className="text-[22px] font-bold leading-none font-[family-name:var(--font-geist)]"
                  style={{ color: strengthColor }}
                >
                  {score}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-[#FFFFFF0A]">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${score}%`, background: strengthColor }}
                />
              </div>

              {/* Checklist */}
              <div className="flex flex-col gap-2">
                {strengthItems.map((item) =>
                  item.done ? (
                    <div key={item.label} className="flex items-center gap-2.5">
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#22c55e20]">
                        <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                          <path
                            d="M1 3L3 5L7 1"
                            stroke="#22c55e"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                      <span className="text-[13px] text-[#5C6078] line-through">
                        {item.label}
                      </span>
                    </div>
                  ) : (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="flex items-center gap-2.5 group"
                    >
                      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#FFFFFF18]" />
                      <span className="text-[13px] text-[#8B8FA5] group-hover:text-[#EAEDF3] transition-colors">
                        {item.label}
                      </span>
                    </Link>
                  ),
                )}
              </div>
            </div>

            {/* Quick nav tiles */}
            <div className="flex flex-col gap-3">
              <NavTile
                href="/dashboard/projects"
                icon={<Briefcase size={16} strokeWidth={1.5} />}
                label="Projects"
                meta={`${projects.length} project${projects.length !== 1 ? "s" : ""}`}
              />
              <NavTile
                href="/dashboard/log"
                icon={<PenLine size={16} strokeWidth={1.5} />}
                label="Work log"
                meta={`${workEntries.length} entr${workEntries.length !== 1 ? "ies" : "y"}`}
              />
              <NavTile
                href="/dashboard/integrations"
                icon={<GitCommit size={16} strokeWidth={1.5} />}
                label="Integrations"
                meta={
                  builder.githubUsername ? "GitHub connected" : "Not connected"
                }
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────

function QuickAction({
  href,
  icon,
  label,
}: {
  href: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-[12px] border border-[#FFFFFF14] bg-[#FFFFFF09] px-4 py-2.5 text-[13px] font-medium text-[#EAEDF3] backdrop-blur-[56px] transition-colors hover:border-[#FFFFFF22] hover:bg-[#FFFFFF12]"
    >
      <span className="text-[#8B8FA5]">{icon}</span>
      {label}
    </Link>
  );
}

function NavTile({
  href,
  icon,
  label,
  meta,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  meta: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-[14px] border border-[#FFFFFF0A] bg-[#FFFFFF05] px-4 py-3 transition-colors hover:border-[#FFFFFF18] hover:bg-[#FFFFFF0A]"
    >
      <div className="flex items-center gap-3">
        <span className="text-[#5C6078]">{icon}</span>
        <span className="text-[13px] font-medium text-[#EAEDF3]">{label}</span>
      </div>
      <span className="text-[12px] text-[#5C6078]">{meta}</span>
    </Link>
  );
}
