"use client";

import {
  IconBell,
  IconCalendar,
  IconChevronDown,
  IconChevronRight,
  IconFlame,
  IconHeartHandshake,
  IconSpeakerphone,
  IconPlus,
  IconRocket,
  IconSearch,
  IconSparkles,
  IconUsers,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import { useState } from "react";

import { ANIMATIONS } from "@/lib/animations";

// ─── Types ───────────────────────────────────────────────────────────

interface LeaderboardEntry {
  rank: number;
  name: string;
  tagline: string;
  streak: number;
  score: number;
  gradient: string;
  highlight?: boolean;
}

interface ActivityEntry {
  id: string;
  text: string;
  time: string;
  accent: "success" | "accent" | "warning";
}

interface UpcomingSession {
  id: string;
  badge: string;
  badgeTone: "accent" | "neutral";
  time: string;
  title: string;
  sub: string;
}

interface NewMember {
  id: string;
  name: string;
  role: string;
  gradient: string;
}

// ─── Constants ───────────────────────────────────────────────────────

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

const LEADERBOARD: LeaderboardEntry[] = [
  {
    rank: 1,
    name: "Marcus Chen",
    tagline: "AI infra · shipping daily",
    streak: 12,
    score: 948,
    gradient: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
    highlight: true,
  },
  {
    rank: 2,
    name: "Sarah Kim",
    tagline: "Design tools · 3 vouches",
    streak: 9,
    score: 802,
    gradient: "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
  },
  {
    rank: 3,
    name: "Devon Park",
    tagline: "Fintech · launched public beta",
    streak: 7,
    score: 714,
    gradient: "linear-gradient(135deg, #F59E0B 0%, #F97316 100%)",
  },
  {
    rank: 4,
    name: "Priya Raman",
    tagline: "Dev tools · 2 vouches received",
    streak: 5,
    score: 621,
    gradient: "linear-gradient(135deg, #10B981 0%, #34D399 100%)",
  },
  {
    rank: 5,
    name: "Jordan Wu",
    tagline: "Creator economy · new repo",
    streak: 4,
    score: 542,
    gradient: "linear-gradient(135deg, #EC4899 0%, #F43F5E 100%)",
  },
];

const ACTIVITY: ActivityEntry[] = [
  {
    id: "a1",
    text: "Marcus Chen shipped 'ClaudeVoice v0.3' — shipped 4 features this week",
    time: "12m ago",
    accent: "success",
  },
  {
    id: "a2",
    text: "Sarah Kim vouched for Devon Park — 'Real deal builder, ships fast'",
    time: "1h ago",
    accent: "accent",
  },
  {
    id: "a3",
    text: "New project launched: 'InboxZero AI' by Priya Raman",
    time: "2h ago",
    accent: "warning",
  },
  {
    id: "a4",
    text: "Jordan Wu hit 10k followers on X — first Spring '26 cohort to cross",
    time: "4h ago",
    accent: "success",
  },
  {
    id: "a5",
    text: "Lena Ortiz vouched for Marcus Chen — 'Mentored 3 others through integration'",
    time: "6h ago",
    accent: "accent",
  },
  {
    id: "a6",
    text: "Alex Tran pushed first customer payment — $2,400 ARR locked in",
    time: "1d ago",
    accent: "success",
  },
];

const UPCOMING: UpcomingSession[] = [
  {
    id: "s1",
    badge: "TONIGHT",
    badgeTone: "accent",
    time: "7:00 PM",
    title: "Demo Day prep — live feedback",
    sub: "Sarah K · 8 RSVP'd",
  },
  {
    id: "s2",
    badge: "THU",
    badgeTone: "neutral",
    time: "Apr 24 · 4:00 PM",
    title: "Portfolio review workshop",
    sub: "Devon P · 12 RSVP'd",
  },
  {
    id: "s3",
    badge: "FRI",
    badgeTone: "neutral",
    time: "Apr 25 · 11:00 AM",
    title: "Office hours with Boris",
    sub: "Drop-in · 30 min slots",
  },
];

const NEW_MEMBERS: NewMember[] = [
  {
    id: "m1",
    name: "Elena Martinez",
    role: "ML researcher · NYC",
    gradient: "linear-gradient(135deg, #22D3EE 0%, #3B82F6 100%)",
  },
  {
    id: "m2",
    name: "Kenji Watanabe",
    role: "iOS eng · Tokyo",
    gradient: "linear-gradient(135deg, #A855F7 0%, #EC4899 100%)",
  },
  {
    id: "m3",
    name: "Olivia Reed",
    role: "Founder · Austin",
    gradient: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
  },
  {
    id: "m4",
    name: "Tomás Silva",
    role: "Creator · São Paulo",
    gradient: "linear-gradient(135deg, #F97316 0%, #EF4444 100%)",
  },
];

// ─── Sub-components ──────────────────────────────────────────────────

function KpiCard({
  icon: Icon,
  label,
  value,
  change,
  changeColor = "#10B981",
  iconColor = "#3B82F6",
  accentGradient = "linear-gradient(90deg, #3B82F6, #60A5FA)",
}: {
  icon: typeof IconUsers;
  label: string;
  value: string;
  change: string;
  changeColor?: string;
  iconColor?: string;
  accentGradient?: string;
}) {
  return (
    <div className="flex-1 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] backdrop-blur-[32px] shadow-[0_4px_24px_rgba(0,0,0,0.25)] overflow-hidden">
      <div className="h-[3px] w-full" style={{ background: accentGradient }} />
      <div className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Icon size={16} style={{ color: iconColor }} />
          <span className="text-xs text-[#8B8FA5]">{label}</span>
          <span
            className="ml-auto inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ color: changeColor, background: `${changeColor}1A` }}
          >
            {change}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[32px] font-bold tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            {value}
          </span>
        </div>
      </div>
    </div>
  );
}

function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <div
      className={`flex items-center gap-4 rounded-[14px] px-3.5 py-3 ${
        entry.highlight
          ? "border border-[#3B82F630] bg-[#3B82F61A]"
          : "border border-[#FFFFFF14] bg-[#FFFFFF0A]"
      }`}
    >
      <span
        className="w-5 shrink-0 text-center text-[18px] font-bold font-[family-name:var(--font-geist-mono)]"
        style={{ color: entry.highlight ? "#3B82F6" : "#8B8FA5" }}
      >
        {entry.rank}
      </span>
      <div
        className="h-9 w-9 shrink-0 rounded-full"
        style={{ background: entry.gradient }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#EAEDF3]">
          {entry.name}
        </p>
        <p className="truncate text-xs text-[#5C6078]">{entry.tagline}</p>
      </div>
      <div className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B1A] px-2.5 py-1">
        <IconFlame size={12} className="text-[#F59E0B]" />
        <span className="text-xs font-semibold text-[#F59E0B] font-[family-name:var(--font-geist-mono)]">
          {entry.streak}
        </span>
      </div>
      <span className="w-[48px] shrink-0 text-right text-sm font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist-mono)]">
        {entry.score}
      </span>
    </div>
  );
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const accentColor =
    entry.accent === "success"
      ? "#10B981"
      : entry.accent === "warning"
        ? "#F59E0B"
        : "#3B82F6";
  const hasBorder = entry.accent === "accent" || entry.accent === "warning";

  return (
    <div
      className="flex items-start gap-3 py-3"
      style={
        hasBorder
          ? { borderLeft: `2px solid ${accentColor}`, paddingLeft: 12 }
          : { paddingLeft: 14 }
      }
    >
      <span
        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: accentColor }}
      />
      <p className="flex-1 text-[13px] leading-[1.5] text-[#EAEDF3]">
        {entry.text}
      </p>
      <span className="shrink-0 text-xs text-[#5C6078]">{entry.time}</span>
    </div>
  );
}

function UpcomingCard({ session }: { session: UpcomingSession }) {
  const badgeStyle =
    session.badgeTone === "accent"
      ? {
          background: "#3B82F61F",
          color: "#3B82F6",
        }
      : {
          background: "#FFFFFF0A",
          color: "#8B8FA5",
        };

  return (
    <div className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF0A] p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <span
          className="inline-flex items-center rounded-md px-2 py-[3px] text-[10px] font-bold tracking-[0.15em] font-[family-name:var(--font-geist-mono)]"
          style={badgeStyle}
        >
          {session.badge}
        </span>
        <span className="text-xs text-[#5C6078]">{session.time}</span>
      </div>
      <h4 className="mb-1 text-base font-semibold leading-[1.3] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
        {session.title}
      </h4>
      <p className="text-xs text-[#5C6078]">{session.sub}</p>
    </div>
  );
}

function MemberRow({ member }: { member: NewMember }) {
  return (
    <div className="flex items-center gap-3 px-1 py-2">
      <div
        className="h-9 w-9 shrink-0 rounded-full"
        style={{ background: member.gradient }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-[#EAEDF3]">
          {member.name}
        </p>
        <p className="truncate text-[11px] text-[#5C6078]">{member.role}</p>
      </div>
      <button className="inline-flex items-center gap-1 rounded-full border border-[#3B82F630] bg-[#3B82F61A] px-2.5 py-1 text-[11px] font-medium text-[#3B82F6] hover:bg-[#3B82F630] transition-colors">
        <IconPlus size={10} />
        Add
      </button>
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────

export function CohortHubScreen() {
  const [search, setSearch] = useState("");

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: GRADIENT_BG }}
      />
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
        {/* Page Chrome: Search + Right Group */}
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
              placeholder="Search cohort members, projects, sessions..."
              className="flex-1 bg-transparent text-base text-[#EAEDF3] placeholder:text-[#5C6078] outline-none font-[family-name:var(--font-geist)]"
            />
            <span className="inline-flex h-6 items-center justify-center rounded-md border border-[#FFFFFF14] bg-[#FFFFFF0A] px-2 text-[11px] font-medium text-[#5C6078] font-[family-name:var(--font-geist)]">
              ⌘K
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3B82F6] px-5 text-sm font-medium text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]">
              <IconPlus size={16} />
              Submit project
            </button>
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

        {/* Title Section */}
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.04 }}
          className="mb-6 flex flex-col gap-3.5"
        >
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#3B82F630] bg-[#3B82F61F] px-3.5 py-1.5 shadow-[0_0_24px_rgba(59,130,246,0.15)]">
            <IconSparkles size={12} className="text-[#3B82F6]" />
            <span className="text-[11px] font-semibold tracking-[0.2em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
              COHORT HUB · WEEK 8 OF 12
            </span>
          </span>
          <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            UB Builders — Spring 2026
          </h1>
          <p className="text-base leading-[1.5] text-[#8B8FA5]">
            24 builders shipping real products. 4 weeks until Demo Day.
          </p>
        </m.div>

        {/* KPIs */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.08 }}
          className="mb-6 flex gap-4"
        >
          <KpiCard
            icon={IconUsers}
            label="Members"
            value="24"
            change="+4 new"
            accentGradient="linear-gradient(90deg, #06B6D4, #3B82F6)"
          />
          <KpiCard
            icon={IconRocket}
            label="Active projects"
            value="18"
            change="+3 this wk"
            iconColor="#10B981"
            changeColor="#10B981"
            accentGradient="linear-gradient(90deg, #10B981, #34D399)"
          />
          <KpiCard
            icon={IconHeartHandshake}
            label="Vouches exchanged"
            value="142"
            change="+28%"
            iconColor="#F59E0B"
            changeColor="#F59E0B"
            accentGradient="linear-gradient(90deg, #F59E0B, #FBBF24)"
          />
          <KpiCard
            icon={IconCalendar}
            label="Until demo day"
            value="4w"
            change="Apr 30"
            iconColor="#8B5CF6"
            changeColor="#8B5CF6"
            accentGradient="linear-gradient(90deg, #8B5CF6, #A78BFA)"
          />
        </m.div>

        {/* Body columns */}
        <div className="flex gap-6">
          {/* Left column */}
          <div className="min-w-0 flex-1 space-y-6">
            {/* Momentum Panel */}
            <m.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.12 }}
              className="rounded-3xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-7 backdrop-blur-[32px] shadow-[0_8px_40px_rgba(0,0,0,0.25)]"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Momentum
                  </h2>
                  <p className="mt-1 text-[13px] text-[#5C6078]">
                    Top builders this week
                  </p>
                </div>
                <button className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#FFFFFF14] bg-[#FFFFFF0A] px-3 text-xs font-medium text-[#8B8FA5] hover:text-[#EAEDF3] transition-colors">
                  Leaderboard
                  <IconChevronRight size={14} />
                </button>
              </div>
              <div className="space-y-2">
                {LEADERBOARD.map((entry) => (
                  <LeaderboardRow key={entry.rank} entry={entry} />
                ))}
              </div>
            </m.section>

            {/* Activity Panel */}
            <m.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.16 }}
              className="rounded-3xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-7 backdrop-blur-[32px] shadow-[0_8px_40px_rgba(0,0,0,0.25)]"
            >
              <div className="mb-3 flex items-end justify-between">
                <div>
                  <h2 className="text-[22px] font-semibold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Recent Activity
                  </h2>
                  <p className="mt-1 text-[13px] text-[#5C6078]">
                    What the cohort shipped today
                  </p>
                </div>
                <button className="text-[13px] font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors">
                  View all
                </button>
              </div>
              <div className="divide-y divide-[#FFFFFF0A]">
                {ACTIVITY.map((entry) => (
                  <ActivityRow key={entry.id} entry={entry} />
                ))}
              </div>
            </m.section>
          </div>

          {/* Right column */}
          <div className="w-[320px] shrink-0 space-y-6">
            {/* Upcoming */}
            <m.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.14 }}
              className="rounded-3xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-6 backdrop-blur-[32px] shadow-[0_8px_40px_rgba(0,0,0,0.25)]"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Upcoming Events
                </h3>
                <span className="text-[13px] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                  3
                </span>
              </div>
              <div className="space-y-3">
                {UPCOMING.map((session) => (
                  <UpcomingCard key={session.id} session={session} />
                ))}
              </div>
            </m.section>

            {/* New Members */}
            <m.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.18 }}
              className="rounded-3xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-6 backdrop-blur-[32px] shadow-[0_8px_40px_rgba(0,0,0,0.25)]"
            >
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    New Members
                  </h3>
                  <p className="mt-0.5 text-xs text-[#5C6078]">
                    Joined this week
                  </p>
                </div>
                <button className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors">
                  See all
                </button>
              </div>
              <div className="space-y-1">
                {NEW_MEMBERS.map((member) => (
                  <MemberRow key={member.id} member={member} />
                ))}
              </div>
            </m.section>

            {/* Announcements */}
            <m.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.22 }}
              className="overflow-hidden rounded-3xl border border-[#3B82F630] p-6 backdrop-blur-[32px] shadow-[0_8px_40px_rgba(59,130,246,0.19)]"
              style={{
                background:
                  "linear-gradient(135deg, #3B82F622 0%, #6366F118 100%)",
              }}
            >
              <div className="mb-3 flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#3B82F6]">
                  <IconSpeakerphone size={16} className="text-[#0A0D14]" />
                </span>
                <h3 className="text-base font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Announcements
                </h3>
              </div>
              <p className="mb-4 text-[13px] leading-[1.5] text-[#8B8FA5]">
                Submissions for the Spring &apos;26 showcase close midnight PST
                Apr 29. Your primary project + a 90-second loom are required.
              </p>
              <div className="mb-4 h-px bg-[#FFFFFF0F]" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="h-5 w-5 rounded-full"
                    style={{
                      background:
                        "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
                    }}
                  />
                  <span className="text-[11px] text-[#5C6078]">
                    Posted by Boris · 2d ago
                  </span>
                </div>
                <button className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors">
                  Read <IconChevronRight size={12} className="inline" />
                </button>
              </div>
            </m.section>
          </div>
        </div>

        {/* Bottom CTA */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.24 }}
          className="mt-6 flex items-center justify-between gap-4 rounded-3xl border border-[#3B82F630] px-7 py-5 backdrop-blur-[32px] shadow-[0_8px_40px_rgba(59,130,246,0.19)]"
          style={{
            background:
              "linear-gradient(90deg, #3B82F620 0%, #6366F118 50%, #3B82F620 100%)",
          }}
        >
          <div className="flex items-center gap-4">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-[14px] shadow-[0_4px_16px_rgba(59,130,246,0.4)]"
              style={{ background: "#3B82F6" }}
            >
              <IconSparkles size={22} className="text-white" />
            </div>
            <div>
              <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                Demo Day is April 30
              </h3>
              <p className="text-[13px] text-[#8B8FA5]">
                Submit your showcase — video + deck due by Tuesday midnight
              </p>
            </div>
          </div>
          <button className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3B82F6] px-5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]">
            Submit showcase
          </button>
        </m.div>
      </div>
    </div>
  );
}
