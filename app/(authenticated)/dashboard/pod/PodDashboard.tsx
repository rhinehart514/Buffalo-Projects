"use client";

import type { ReactNode } from "react";
import {
  IconCopy,
  IconExternalLink,
  IconHeart,
  IconRocket,
  IconShieldCheck,
  IconTrophy,
  IconUsers,
  IconVideo,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import type { PodMember } from "./usePodData";

import {
  butterTransition,
  dashboardStagger,
  staggerContainer,
  staggerItem,
  liftHover,
  smoothTransition,
} from "@/lib/animations";
import type { Milestone, Pod, Session } from "@/types/accelerator";

// ── Types ──────────────────────────────────────────────────────────────

interface PodDashboardProps {
  pod: Pod;
  members: PodMember[];
  milestones: Milestone[];
  session: Session | null;
  currentUid: string;
}

// ── Helpers ────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function relativeDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = Date.now();
  const diff = now - d.getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days === 1) {
    return "yesterday";
  }
  if (days < 7) {
    return `${days}d ago`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "Session in 2 days" / "Session was 3 days ago" / "Session is today" */
function sessionCountdown(scheduledAt: Date | string): string {
  const d =
    typeof scheduledAt === "string" ? new Date(scheduledAt) : scheduledAt;
  const now = new Date();
  // Zero out time for day-level comparison
  const sessionDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = sessionDay.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / 86_400_000);

  if (diffDays === 0) {
    return "Session is today";
  }
  if (diffDays === 1) {
    return "Session tomorrow";
  }
  if (diffDays > 1) {
    return `Session in ${diffDays} days`;
  }
  if (diffDays === -1) {
    return "Session was yesterday";
  }
  return `Session was ${Math.abs(diffDays)} days ago`;
}

/** Group milestones by calendar day label */
function groupByDay(
  milestones: Milestone[],
): { label: string; items: Milestone[] }[] {
  const groups = new Map<string, Milestone[]>();

  for (const ms of milestones) {
    const d =
      typeof ms.createdAt === "string" ? new Date(ms.createdAt) : ms.createdAt;
    const now = new Date();
    const msDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round(
      (today.getTime() - msDay.getTime()) / 86_400_000,
    );

    let label: string;
    if (diffDays === 0) {
      label = "Today";
    } else if (diffDays === 1) {
      label = "Yesterday";
    } else if (diffDays < 7) {
      label = d.toLocaleDateString("en-US", { weekday: "long" });
    } else {
      label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    }

    const existing = groups.get(label);
    if (existing) {
      existing.push(ms);
    } else {
      groups.set(label, [ms]);
    }
  }

  return Array.from(groups.entries()).map(([label, items]) => ({
    label,
    items,
  }));
}

// ── Section Label ─────────────────────────────────────────────────────

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
      {children}
    </p>
  );
}

// ── Vouch Button ───────────────────────────────────────────────────────

function VouchButton({ builderId }: { builderId: string }) {
  const [creating, setCreating] = useState(false);

  const handleVouch = useCallback(async () => {
    setCreating(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Sign in to vouch.");
        setCreating(false);
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch("/api/vouch", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ builderId }),
      });

      if (!res.ok) {
        toast.error("Could not create vouch link.");
        setCreating(false);
        return;
      }

      const data = (await res.json()) as { token?: string };
      if (data.token) {
        const link = `${window.location.origin}/vouch/${data.token}`;
        await navigator.clipboard.writeText(link);
        toast.success("Vouch link copied! Share it with someone.");
      }
    } catch {
      toast.error("Something went wrong.");
    } finally {
      setCreating(false);
    }
  }, [builderId]);

  return (
    <button
      onClick={() => void handleVouch()}
      disabled={creating}
      className="flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
    >
      <IconCopy size={12} />
      {creating ? "Creating..." : "Vouch"}
    </button>
  );
}

// ── Member Card ────────────────────────────────────────────────────────

function MemberCard({
  member,
  isLead,
  isYou,
  latestMilestone,
}: {
  member: PodMember;
  isLead: boolean;
  isYou: boolean;
  latestMilestone: Milestone | undefined;
}) {
  return (
    <m.div
      variants={staggerItem}
      {...liftHover}
      className="rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md hover:shadow-foreground/5 hover:border-foreground/10"
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        {member.avatarUrl ? (
          <Image
            src={member.avatarUrl}
            alt={member.name}
            width={40}
            height={40}
            className="rounded-full object-cover shrink-0"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-xs font-bold text-muted-foreground shrink-0">
            {getInitials(member.name)}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Link
              href={`/b/${member.handle}`}
              className="text-sm font-semibold text-foreground hover:text-primary transition-colors no-underline truncate"
            >
              {member.name}
            </Link>
            {isLead && (
              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary uppercase tracking-wider">
                Lead
              </span>
            )}
            {isYou && (
              <span className="shrink-0 text-[10px] text-muted-foreground">
                (you)
              </span>
            )}
          </div>
          {member.oneLiner && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
              {member.oneLiner}
            </p>
          )}

          {/* Latest milestone inline */}
          {latestMilestone && (
            <p className="text-[11px] text-muted-foreground/70 mt-1 line-clamp-1">
              <span className="text-primary/70 font-medium">Shipped:</span>{" "}
              {latestMilestone.shipped}
            </p>
          )}

          {/* Tags + vouch count row */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {member.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                {tag}
              </span>
            ))}
            {(member.vouchCount ?? 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground/70">
                <IconHeart size={10} className="text-primary/50" />
                {member.vouchCount}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/50">
        <Link
          href={`/b/${member.handle}`}
          className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors no-underline"
        >
          <IconExternalLink size={12} />
          Profile
        </Link>
        {!isYou && <VouchButton builderId={member.uid} />}
      </div>
    </m.div>
  );
}

// ── Session Card ───────────────────────────────────────────────────────

function SessionCard({ session }: { session: Session | null }) {
  if (!session) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-5 text-center">
        <IconVideo
          size={20}
          className="text-muted-foreground/30 mx-auto mb-2"
        />
        <p className="text-sm font-medium text-foreground">
          No session scheduled
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          No session scheduled this week. Check back or ask your pod lead.
        </p>
      </div>
    );
  }

  const scheduled = new Date(session.scheduledAt);
  const dateStr = scheduled.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timeStr = scheduled.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const countdown = sessionCountdown(session.scheduledAt);

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-2">
        <SectionLabel>This Week</SectionLabel>
        <span className="text-[10px] font-medium text-primary">
          {countdown}
        </span>
      </div>
      <p className="text-sm font-semibold text-foreground">{session.title}</p>
      <p className="text-xs text-muted-foreground mt-1">
        {dateStr} at {timeStr}
      </p>
      {session.description && (
        <p className="text-xs text-muted-foreground/70 mt-1 line-clamp-2">
          {session.description}
        </p>
      )}
      {session.zoomLink && (
        <a
          href={session.zoomLink}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors no-underline shadow-sm"
        >
          <IconVideo size={16} />
          Join Zoom
        </a>
      )}
    </div>
  );
}

// ── Milestone Feed ─────────────────────────────────────────────────────

function MilestoneFeed({
  milestones,
  members,
}: {
  milestones: Milestone[];
  members: PodMember[];
}) {
  const memberMap = new Map(members.map((m) => [m.uid, m]));

  if (milestones.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center">
        <IconRocket
          size={24}
          className="text-muted-foreground/30 mx-auto mb-2"
        />
        <p className="text-sm font-medium text-foreground">No milestones yet</p>
        <p className="text-xs text-muted-foreground mt-1 mb-3">
          Your pod hasn&apos;t logged milestones yet. Be the first!
        </p>
        <Link
          href="/dashboard/milestones/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all no-underline"
        >
          <IconRocket size={13} />
          Log a milestone
        </Link>
      </div>
    );
  }

  const grouped = groupByDay(milestones);

  return (
    <m.div
      variants={staggerContainer}
      initial="initial"
      animate="animate"
      className="space-y-4"
    >
      {grouped.map((group) => (
        <div key={group.label}>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground/60 mb-2">
            {group.label}
          </p>
          <div className="space-y-2">
            {group.items.map((ms) => {
              const member = memberMap.get(ms.builderId);
              const name = member?.name ?? "Unknown";
              const avatarUrl = member?.avatarUrl;
              const handle = member?.handle;

              return (
                <m.div
                  key={ms.id}
                  variants={staggerItem}
                  transition={smoothTransition}
                  className="rounded-lg border border-border bg-card p-3"
                >
                  <div className="flex items-start gap-2.5">
                    {/* Mini avatar */}
                    {avatarUrl ? (
                      <Image
                        src={avatarUrl}
                        alt={name}
                        width={24}
                        height={24}
                        className="rounded-full object-cover shrink-0 mt-0.5"
                      />
                    ) : (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-[9px] font-bold text-muted-foreground shrink-0 mt-0.5">
                        {getInitials(name)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {handle ? (
                          <Link
                            href={`/b/${handle}`}
                            className="text-xs font-semibold text-foreground hover:text-primary transition-colors no-underline"
                          >
                            {name}
                          </Link>
                        ) : (
                          <span className="text-xs font-semibold text-foreground">
                            {name}
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground/60">
                          {relativeDate(ms.createdAt)}
                        </span>
                        {ms.week && (
                          <span className="text-[10px] text-muted-foreground/60">
                            W{ms.week}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {ms.shipped}
                      </p>
                      {ms.evidenceLinks && ms.evidenceLinks.length > 0 && (
                        <div className="flex items-center gap-2 mt-1.5">
                          {ms.evidenceLinks.slice(0, 2).map((link, i) => (
                            <a
                              key={i}
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
                            >
                              <IconExternalLink size={10} />
                              Evidence
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </m.div>
              );
            })}
          </div>
        </div>
      ))}
    </m.div>
  );
}

// ── Stats Header ───────────────────────────────────────────────────────

function StatsHeader({
  memberCount,
  weekMilestones,
  totalVouches,
}: {
  memberCount: number;
  weekMilestones: number;
  totalVouches: number;
}) {
  const stats = [
    {
      icon: <IconUsers size={14} className="text-primary" />,
      value: memberCount,
      label: "members",
    },
    {
      icon: <IconTrophy size={14} className="text-primary" />,
      value: weekMilestones,
      label: "shipped this week",
    },
    {
      icon: <IconHeart size={14} className="text-primary" />,
      value: totalVouches,
      label: "vouches",
    },
  ];

  return (
    <div className="flex items-center gap-4 flex-wrap">
      {stats.map((s) => (
        <div key={s.label} className="flex items-center gap-1.5">
          {s.icon}
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {s.value}
          </span>
          <span className="text-[10px] text-muted-foreground">{s.label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────

export function PodDashboard({
  pod,
  members,
  milestones,
  session,
  currentUid,
}: PodDashboardProps) {
  // Derive per-member latest milestone
  const latestMilestoneByMember = useMemo(() => {
    const map = new Map<string, Milestone>();
    // milestones are presumably sorted newest-first; take first per builder
    for (const ms of milestones) {
      if (!map.has(ms.builderId)) {
        map.set(ms.builderId, ms);
      }
    }
    return map;
  }, [milestones]);

  // Milestones this week (last 7 days)
  const weekMilestones = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    return milestones.filter((ms) => {
      const d =
        typeof ms.createdAt === "string"
          ? new Date(ms.createdAt)
          : ms.createdAt;
      return d.getTime() > cutoff;
    }).length;
  }, [milestones]);

  // Total vouches across members
  const totalVouches = useMemo(
    () => members.reduce((sum, m) => sum + (m.vouchCount ?? 0), 0),
    [members],
  );

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col overflow-y-auto text-foreground selection:bg-primary/20">
      {/* Header */}
      <m.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={butterTransition}
        className="shrink-0 px-5 pt-5 pb-3 md:px-6 md:pt-6"
      >
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex items-center gap-2">
            <IconShieldCheck size={20} className="text-primary" />
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              {pod.name}
            </h1>
          </div>
          <StatsHeader
            memberCount={members.length}
            weekMilestones={weekMilestones}
            totalVouches={totalVouches}
          />
        </div>
      </m.div>

      {/* Content */}
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="flex-1 min-h-0 px-5 pb-5 md:px-6 md:pb-6"
      >
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Members Grid */}
          <m.div variants={staggerItem}>
            <SectionLabel>Members</SectionLabel>
            <m.div
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              {members.map((member) => (
                <MemberCard
                  key={member.uid}
                  member={member}
                  isLead={member.uid === pod.leadId}
                  isYou={member.uid === currentUid}
                  latestMilestone={latestMilestoneByMember.get(member.uid)}
                />
              ))}
            </m.div>
          </m.div>

          {/* Two-column: Session + Milestones */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Session -- narrower column */}
            <m.div variants={staggerItem}>
              <SectionLabel>Session</SectionLabel>
              <SessionCard session={session} />
            </m.div>

            {/* Milestones -- wider column */}
            <m.div variants={staggerItem} className="md:col-span-2">
              <SectionLabel>Recent Milestones</SectionLabel>
              <MilestoneFeed milestones={milestones} members={members} />
            </m.div>
          </div>
        </div>
      </m.div>
    </div>
  );
}
