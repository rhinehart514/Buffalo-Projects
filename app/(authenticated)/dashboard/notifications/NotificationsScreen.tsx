"use client";

import {
  IconBell,
  IconCalendarEvent,
  IconChevronDown,
  IconClock,
  IconHeartHandshake,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconUser,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import { useMemo, useState } from "react";

import { ANIMATIONS } from "@/lib/animations";

// ─── Types ───────────────────────────────────────────────────────────

type TabKey = "all" | "mentions" | "vouches" | "opportunities" | "system";

type AvatarTone = "accent" | "success" | "warning" | "neutral";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  cta: string;
  tone: AvatarTone;
  unread: boolean;
  category: Exclude<TabKey, "all">;
  group: "today" | "yesterday" | "thisWeek";
  avatarGradient?: string;
  avatarIcon?: typeof IconUser;
}

// ─── Data ────────────────────────────────────────────────────────────

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

const NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n1",
    title: "Sarah Chen vouched for you",
    body: '"Incredible collaborator — deeply thoughtful about product strategy."  ·  12 min ago',
    cta: "View",
    tone: "accent",
    unread: true,
    category: "vouches",
    group: "today",
    avatarGradient: "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
  },
  {
    id: "n2",
    title: "Elena Park invited you to Plaid Integration",
    body: "Join as a founding engineer — 4 mo runway, equity + stipend  ·  2h ago",
    cta: "Accept",
    tone: "accent",
    unread: true,
    category: "opportunities",
    group: "today",
    avatarGradient: "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
  },
  {
    id: "n3",
    title: "Mentor match — Omar Hassan is now available",
    body: "Based on your project interests and skill overlap  ·  4h ago",
    cta: "View",
    tone: "accent",
    unread: true,
    category: "system",
    group: "today",
    avatarGradient: "linear-gradient(135deg, #10B981 0%, #34D399 100%)",
  },
  {
    id: "n4",
    title: "Opportunity closing soon — AI Founders Fellowship",
    body: "Applications close in 18 hours  ·  $25K stipend + 8 week program  ·  6h ago",
    cta: "View",
    tone: "warning",
    unread: true,
    category: "opportunities",
    group: "today",
    avatarIcon: IconClock,
  },
  {
    id: "n5",
    title: "Marcus Kim replied in #design-review",
    body: '"Love the new dashboard layout — one nit on the spacing around..."  ·  1d ago',
    cta: "Reply",
    tone: "neutral",
    unread: false,
    category: "mentions",
    group: "yesterday",
    avatarGradient: "linear-gradient(135deg, #F59E0B 0%, #F97316 100%)",
  },
  {
    id: "n6",
    title: "Milestone completed — Buffalo v0.1 shipped",
    body: "Production deploy successful — all systems green  ·  1d ago",
    cta: "View",
    tone: "success",
    unread: false,
    category: "system",
    group: "yesterday",
    avatarIcon: IconSparkles,
  },
  {
    id: "n7",
    title: "Cohort announcement — Demo Day scheduled",
    body: "May 8 at 5pm PT  ·  RSVP required by April 30  ·  1d ago",
    cta: "RSVP",
    tone: "accent",
    unread: false,
    category: "system",
    group: "yesterday",
    avatarIcon: IconCalendarEvent,
  },
  {
    id: "n8",
    title: "7 people viewed your profile",
    body: "Including 2 recruiters and 1 founder from your cohort  ·  3d ago",
    cta: "View",
    tone: "neutral",
    unread: false,
    category: "system",
    group: "thisWeek",
    avatarIcon: IconUser,
  },
  {
    id: "n9",
    title: "Priya Shah endorsed you for Product Strategy",
    body: "Your Product Strategy skill now has 14 endorsements  ·  4d ago",
    cta: "View",
    tone: "neutral",
    unread: false,
    category: "vouches",
    group: "thisWeek",
    avatarGradient: "linear-gradient(135deg, #EC4899 0%, #F43F5E 100%)",
  },
  {
    id: "n10",
    title: "Your weekly digest is ready",
    body: "3 new opportunities · 2 vouches · 5 profile views this week  ·  5d ago",
    cta: "Open",
    tone: "neutral",
    unread: false,
    category: "system",
    group: "thisWeek",
    avatarIcon: IconHeartHandshake,
  },
];

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "mentions", label: "Mentions" },
  { key: "vouches", label: "Vouches" },
  { key: "opportunities", label: "Opportunities" },
  { key: "system", label: "System" },
];

const GROUP_META: Record<
  NotificationItem["group"],
  { label: string; order: number }
> = {
  today: { label: "TODAY", order: 0 },
  yesterday: { label: "YESTERDAY", order: 1 },
  thisWeek: { label: "THIS WEEK", order: 2 },
};

// ─── Sub-components ──────────────────────────────────────────────────

function NotificationAvatar({ item }: { item: NotificationItem }) {
  if (item.avatarIcon) {
    const Icon = item.avatarIcon;
    const palette =
      item.tone === "warning"
        ? {
            bg: "#F59E0B1F",
            border: "#F59E0B40",
            fg: "#F59E0B",
          }
        : item.tone === "success"
          ? {
              bg: "#10B9811F",
              border: "#10B98140",
              fg: "#10B981",
            }
          : item.tone === "accent"
            ? {
                bg: "#3B82F61F",
                border: "#3B82F640",
                fg: "#3B82F6",
              }
            : {
                bg: "#FFFFFF0A",
                border: "#FFFFFF14",
                fg: "#8B8FA5",
              };
    return (
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
        style={{
          background: palette.bg,
          borderColor: palette.border,
        }}
      >
        <Icon size={16} style={{ color: palette.fg }} />
      </div>
    );
  }

  return (
    <div
      className="h-9 w-9 shrink-0 rounded-full"
      style={{
        background:
          item.avatarGradient ??
          "linear-gradient(135deg, #3B82F6 0%, #60A5FA 100%)",
      }}
    />
  );
}

function NotificationRow({ item }: { item: NotificationItem }) {
  return (
    <div className="flex items-center gap-3.5 rounded-[14px] border border-[#FFFFFF14] bg-[#FFFFFF06] px-5 py-4 backdrop-blur-[32px] transition-colors hover:bg-[#FFFFFF0A]">
      {item.unread && (
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#3B82F6]" />
      )}
      <NotificationAvatar item={item} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
          {item.title}
        </p>
        <p className="mt-0.5 text-[13px] leading-[1.5] text-[#8B8FA5]">
          {item.body}
        </p>
      </div>
      {item.cta === "Accept" ? (
        <button className="shrink-0 inline-flex h-8 items-center justify-center rounded-lg bg-white px-4 text-xs font-semibold text-[#0A0D14] transition-colors hover:bg-[#F4F4F5]">
          {item.cta}
        </button>
      ) : (
        <button className="shrink-0 text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]">
          {item.cta}
        </button>
      )}
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────

export function NotificationsScreen() {
  const [tab, setTab] = useState<TabKey>("all");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const counts = useMemo(() => {
    const base: Record<TabKey, number> = {
      all: NOTIFICATIONS.length,
      mentions: 0,
      vouches: 0,
      opportunities: 0,
      system: 0,
    };
    for (const n of NOTIFICATIONS) {
      base[n.category] += 1;
    }
    return base;
  }, []);

  const unreadCount = useMemo(
    () => NOTIFICATIONS.filter((n) => n.unread).length,
    [],
  );

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = NOTIFICATIONS.filter((n) => {
      if (tab !== "all" && n.category !== tab) {
        return false;
      }
      if (filter === "unread" && !n.unread) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
      );
    });

    const buckets: Record<NotificationItem["group"], NotificationItem[]> = {
      today: [],
      yesterday: [],
      thisWeek: [],
    };
    for (const n of filtered) {
      buckets[n.group].push(n);
    }
    return (
      Object.entries(buckets) as [
        NotificationItem["group"],
        NotificationItem[],
      ][]
    )
      .filter(([, items]) => items.length > 0)
      .sort(([a], [b]) => GROUP_META[a].order - GROUP_META[b].order);
  }, [tab, search, filter]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: GRADIENT_BG }}
      />
      <div
        className="pointer-events-none absolute h-[250px] w-[700px] rounded-full opacity-50"
        style={{
          left: 150,
          top: 40,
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
          top: 500,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.07) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 px-12 py-10 pl-24">
        {/* Page chrome */}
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
              placeholder="Search notifications..."
              className="flex-1 bg-transparent text-[15px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none font-[family-name:var(--font-geist)]"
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
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#3B82F630] bg-[#3B82F61A]"
              aria-label="Notifications"
            >
              <IconBell size={18} className="text-[#3B82F6]" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#3B82F6]" />
              )}
            </button>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-[#FFFFFF14]" />
              <IconChevronDown size={14} className="text-[#8B8FA5]" />
            </div>
          </div>
        </m.div>

        {/* Title section */}
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.04 }}
          className="mb-6 flex items-end justify-between gap-4"
        >
          <div className="flex flex-col gap-3.5">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#3B82F630] bg-[#3B82F61F] px-3.5 py-1.5 shadow-[0_0_24px_rgba(59,130,246,0.15)]">
              <IconBell size={12} className="text-[#3B82F6]" />
              <span className="text-[11px] font-semibold tracking-[0.2em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
                NOTIFICATIONS · {unreadCount} UNREAD
              </span>
            </span>
            <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
              Notifications
            </h1>
            <p className="text-[15px] leading-[1.5] text-[#8B8FA5]">
              Stay on top of what&apos;s happening across your projects and
              opportunities.
            </p>
          </div>
          <div className="flex items-center gap-3 pb-1">
            <button
              onClick={() => setFilter(filter === "unread" ? "all" : "unread")}
              className="text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
            >
              {filter === "unread" ? "Show all" : "Mark all read"}
            </button>
            <button className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-3.5 text-[13px] font-medium text-[#EAEDF3]">
              All notifications
              <IconChevronDown size={14} className="text-[#8B8FA5]" />
            </button>
          </div>
        </m.div>

        {/* Tabs */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.08 }}
          className="mb-7 flex items-center gap-1 border-b border-[#FFFFFF14]"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            const count =
              t.key === "all"
                ? unreadCount
                : NOTIFICATIONS.filter((n) => n.category === t.key && n.unread)
                    .length;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`relative inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold transition-colors font-[family-name:var(--font-geist)] ${
                  active
                    ? "text-[#EAEDF3]"
                    : "text-[#5C6078] hover:text-[#8B8FA5]"
                }`}
              >
                {t.label}
                {count > 0 && (
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-[10px] px-2 text-[10px] font-semibold ${
                      active
                        ? "bg-[#3B82F6] text-white"
                        : "bg-[#FFFFFF0A] text-[#8B8FA5]"
                    }`}
                  >
                    {t.key === "all" ? count : count}
                  </span>
                )}
                {active && (
                  <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[#3B82F6]" />
                )}
              </button>
            );
          })}
          <div className="ml-auto pb-2 pr-1 text-xs text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
            {counts.all} total
          </div>
        </m.div>

        {/* Feed */}
        <div className="space-y-7">
          {groups.length === 0 ? (
            <div className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] py-16 text-center">
              <IconBell size={28} className="mx-auto mb-3 text-[#5C6078]" />
              <p className="text-sm text-[#8B8FA5]">
                No notifications match your filter.
              </p>
            </div>
          ) : (
            groups.map(([groupKey, items], gi) => (
              <m.section
                key={groupKey}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  ...ANIMATIONS.transition.butter,
                  delay: 0.1 + gi * 0.04,
                }}
                className="space-y-2.5"
              >
                <p className="text-[10px] font-bold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                  {GROUP_META[groupKey].label}
                </p>
                <div className="space-y-2.5">
                  {items.map((item) => (
                    <NotificationRow key={item.id} item={item} />
                  ))}
                </div>
              </m.section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
