"use client";

import {
  IconBell,
  IconCalendar,
  IconChevronDown,
  IconCircleCheck,
  IconUsersGroup,
  IconCurrencyDollar,
  IconGauge,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconUsers,
  IconBrandX,
  IconBrandGithub,
  IconBrandDiscord,
  IconBrandLinkedin,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

type FilterKey = "all" | "grants" | "programs" | "partnerships";

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

const CATEGORY_META: Record<
  Exclude<FilterKey, "all">,
  { color: string; accent: string; border: string; label: string }
> = {
  grants: {
    color: "#EF4444",
    accent: "#EF444415",
    border: "#EF444430",
    label: "Grant",
  },
  programs: {
    color: "#10B981",
    accent: "#10B98115",
    border: "#10B98130",
    label: "Program",
  },
  partnerships: {
    color: "#F59E0B",
    accent: "#F59E0B15",
    border: "#F59E0B30",
    label: "Partnership",
  },
};

function categorize(opp: Opportunity): Exclude<FilterKey, "all"> {
  const t = (opp.type || "").toLowerCase();
  if (t === "grant") {
    return "grants";
  }
  if (t === "collaboration" || t === "job") {
    return "partnerships";
  }
  return "programs";
}

const COMING_SOON_DEMO = [
  {
    id: "osa-seed",
    icon: IconCurrencyDollar,
    title: "OSA Seed Grant Round 2025",
    description:
      "Up to $25K in funding for open source projects making real impact.",
    date: "Applications open May 15, 2025",
  },
  {
    id: "accel-8",
    icon: IconGauge,
    title: "Accelerator Batch 8",
    description: "12-week program for early stage open source companies.",
    date: "Applications open June 1, 2025",
  },
  {
    id: "comm-builder",
    icon: IconUsers,
    title: "Community Builder Grant",
    description:
      "Grants for individuals building tools that empower communities.",
    date: "Applications open June 15, 2025",
  },
] as const;

const MORE_DEMO: Array<{
  id: string;
  title: string;
  description: string;
  icon: typeof IconSparkles;
  category: Exclude<FilterKey, "all">;
  date: string;
  status: string;
}> = [
  {
    id: "dev-tools",
    title: "Developer Tools Partnership Program",
    description:
      "Partner with OSA to build the next generation of open source developer tools.",
    icon: IconCircleCheck,
    category: "partnerships",
    date: "May 20, 2025",
    status: "Coming soon",
  },
  {
    id: "open-fellow",
    title: "Open Source Fellowship",
    description:
      "Fellowship for contributors building impactful open source solutions.",
    icon: IconUsers,
    category: "programs",
    date: "June 1, 2025",
    status: "Program",
  },
  {
    id: "social-impact",
    title: "Social Impact Grant",
    description: "Funding open source projects tackling global challenges.",
    icon: IconCurrencyDollar,
    category: "grants",
    date: "June 15, 2025",
    status: "Grant",
  },
];

const WHY_ITEMS = [
  {
    icon: IconCurrencyDollar,
    title: "Funding & resources",
    description: "Grants and support to help you focus on building.",
  },
  {
    icon: IconSparkles,
    title: "Expert mentorship",
    description: "Learn from experienced founders, engineers, and leaders.",
  },
  {
    icon: IconUsersGroup,
    title: "Community & visibility",
    description: "Plug into a network that amplifies your work.",
  },
  {
    icon: IconCircleCheck,
    title: "Long term support",
    description: "Follow-up even after the program ends.",
  },
];

function ComingSoonCard({
  icon: Icon,
  title,
  description,
  date,
  index,
}: {
  icon: typeof IconSparkles;
  title: string;
  description: string;
  date: string;
  index: number;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08 + index * 0.04 }}
      className="flex-1 rounded-[20px] border border-[#FFFFFF14] bg-[#FFFFFF06] p-6 backdrop-blur-[32px] shadow-[0_4px_24px_rgba(0,0,0,0.3),0_-8px_48px_rgba(59,130,246,0.07)]"
    >
      <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#3B82F630] bg-[#3B82F61F] px-2.5 py-1 shadow-[0_0_24px_rgba(59,130,246,0.15)]">
        <IconSparkles size={12} className="text-[#3B82F6]" />
        <span className="text-[10px] font-semibold tracking-[0.15em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
          COMING SOON
        </span>
      </div>

      <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#3B82F625] bg-[#3B82F61F]">
        <Icon size={24} className="text-[#3B82F6]" />
      </div>

      <h3 className="mb-2 text-base font-bold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
        {title}
      </h3>
      <p className="mb-4 text-[13px] leading-[1.5] text-[#8B8FA5]">
        {description}
      </p>

      <div className="mb-4 flex items-center gap-1.5">
        <IconCalendar size={14} className="text-[#5C6078]" />
        <span className="text-xs text-[#5C6078]">{date}</span>
      </div>

      <button className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#FFFFFF14] bg-[#FFFFFF06] text-[13px] font-medium text-[#EAEDF3] transition-colors hover:bg-[#FFFFFF0A]">
        <IconBell size={14} />
        Notify me
      </button>
    </m.div>
  );
}

function OpportunityRow({
  item,
  index,
}: {
  item: (typeof MORE_DEMO)[number];
  index: number;
}) {
  const meta = CATEGORY_META[item.category];
  const Icon = item.icon;

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.14 + index * 0.04 }}
      className="flex items-center justify-between gap-4 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-5 py-4 backdrop-blur-[32px] shadow-[0_4px_16px_rgba(0,0,0,0.25)]"
    >
      <div className="flex flex-1 items-center gap-3.5 min-w-0">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${meta.color}20` }}
        >
          <Icon size={22} style={{ color: meta.color }} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            {item.title}
          </h4>
          <p className="truncate text-[13px] text-[#8B8FA5]">
            {item.description}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 shrink-0">
        <span
          className="inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium"
          style={{
            backgroundColor: meta.accent,
            borderColor: meta.border,
            color: meta.color,
          }}
        >
          {meta.label}
        </span>
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-xs font-medium text-[#8B8FA5]">
            Coming soon
          </span>
          <span className="text-xs text-[#5C6078]">{item.date}</span>
        </div>
        <button className="inline-flex h-9 items-center justify-center rounded-full border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-[13px] font-medium text-[#EAEDF3] transition-colors hover:bg-[#FFFFFF0A]">
          Notify me
        </button>
      </div>
    </m.div>
  );
}

export function OpportunitiesScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [email, setEmail] = useState("");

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
        const res = await fetch("/api/opportunities", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { opportunities: Opportunity[] };
          setOpportunities(data.opportunities ?? []);
        }
      } catch {
        toast.error("Failed to load opportunities.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, authLoading]);

  const counts = useMemo(() => {
    const base = {
      all: MORE_DEMO.length + COMING_SOON_DEMO.length,
      grants: 0,
      programs: 0,
      partnerships: 0,
    };
    for (const item of MORE_DEMO) {
      base[item.category] += 1;
    }
    if (opportunities.length > 0) {
      base.all = opportunities.length;
      base.grants = 0;
      base.programs = 0;
      base.partnerships = 0;
      for (const opp of opportunities) {
        base[categorize(opp)] += 1;
      }
    }
    return base;
  }, [opportunities]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MORE_DEMO.filter((item) => {
      if (filter !== "all" && item.category !== filter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [filter, search]);

  const tabs: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: "all", label: "All opportunities", count: counts.all },
    { key: "grants", label: "Grants", count: counts.grants },
    { key: "programs", label: "Programs", count: counts.programs },
    { key: "partnerships", label: "Partnerships", count: counts.partnerships },
  ];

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
        {/* Header: Search + Right Group */}
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center justify-between gap-4"
        >
          <div className="flex h-11 w-[480px] items-center gap-2.5 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 backdrop-blur-[24px]">
            <IconSearch size={18} className="text-[#5C6078]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search opportunities, grants, programs..."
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
          transition={{ delay: 0.04 }}
          className="mb-6 flex flex-col gap-3.5"
        >
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#3B82F630] bg-[#3B82F61F] px-3.5 py-1.5 shadow-[0_0_24px_rgba(59,130,246,0.15)]">
            <IconSparkles size={12} className="text-[#3B82F6]" />
            <span className="text-[11px] font-semibold tracking-[0.2em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
              OPPORTUNITIES HUB
            </span>
          </span>
          <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Opportunities
          </h1>
          <p className="text-[15px] leading-[1.5] text-[#8B8FA5]">
            Explore upcoming opportunities, programs and grants.
          </p>
        </m.div>

        {/* Filter Bar */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.08 }}
          className="mb-6 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            {tabs.map((tab) => {
              const isActive = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#3B82F6] text-white shadow-[0_0_8px_rgba(59,130,246,0.4)]"
                      : "border border-[#FFFFFF14] bg-[#FFFFFF06] text-[#8B8FA5] hover:text-[#EAEDF3]"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[#FFFFFF0A] text-[#8B8FA5]"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
          <button className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-3.5 text-[13px] font-medium text-[#8B8FA5]">
            Upcoming
            <IconChevronDown size={14} />
          </button>
        </m.div>

        {/* Body Columns */}
        <div className="flex gap-6">
          {/* Left */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* Coming Soon */}
            <section>
              <div className="mb-5 flex items-center gap-2.5">
                <IconSparkles size={22} className="text-[#3B82F6]" />
                <h2 className="text-lg font-bold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Coming soon
                </h2>
              </div>
              <div className="flex gap-4">
                {COMING_SOON_DEMO.map((item, i) => (
                  <ComingSoonCard
                    key={item.id}
                    icon={item.icon}
                    title={item.title}
                    description={item.description}
                    date={item.date}
                    index={i}
                  />
                ))}
              </div>
            </section>

            {/* More Opportunities */}
            <section>
              <div className="mb-4 flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  More opportunities
                </h2>
              </div>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-2xl bg-[#FFFFFF06]"
                    />
                  ))}
                </div>
              ) : filteredRows.length > 0 ? (
                <div className="space-y-4">
                  {filteredRows.map((item, i) => (
                    <OpportunityRow key={item.id} item={item} index={i} />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] py-12 text-center">
                  <p className="text-sm text-[#8B8FA5]">
                    No opportunities match your filter.
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Right Column */}
          <div className="w-[300px] shrink-0 space-y-4">
            {/* Why these opportunities? */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-6 backdrop-blur-[32px]"
            >
              <h3 className="mb-5 text-base font-bold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                Why these opportunities?
              </h3>
              <div className="space-y-5">
                {WHY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3B82F61A]">
                        <Icon size={16} className="text-[#3B82F6]" />
                      </div>
                      <div className="flex-1">
                        <h4 className="mb-1 text-[13px] font-semibold text-[#EAEDF3]">
                          {item.title}
                        </h4>
                        <p className="text-xs leading-[1.45] text-[#8B8FA5]">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </m.div>

            {/* Stay in the loop */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14 }}
              className="overflow-hidden rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-5 backdrop-blur-[32px]"
            >
              <h3 className="mb-2 text-lg font-bold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                Stay in the loop
              </h3>
              <p className="mb-4 text-[13px] leading-[1.45] text-[#8B8FA5]">
                Follow us for updates on new opportunities and programs.
              </p>
              <div className="mb-4 flex gap-3">
                {[
                  IconBrandX,
                  IconBrandGithub,
                  IconBrandDiscord,
                  IconBrandLinkedin,
                ].map((Icon, i) => (
                  <button
                    key={i}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF0A] transition-colors hover:bg-[#FFFFFF14]"
                    aria-label="Social link"
                  >
                    <Icon size={18} className="text-[#8B8FA5]" />
                  </button>
                ))}
              </div>
              <div
                className="h-[140px] w-full rounded-xl bg-cover bg-center"
                style={{
                  backgroundImage:
                    "radial-gradient(ellipse at 30% 30%, rgba(59,130,246,0.4) 0%, rgba(10,14,22,0.8) 50%, #0A0D16 100%)",
                }}
              />
            </m.div>
          </div>
        </div>

        {/* Bottom CTA */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-6 py-5 backdrop-blur-[32px]"
        >
          <div className="flex items-center gap-3">
            <IconSparkles size={20} className="text-[#3B82F6]" />
            <div>
              <h3 className="text-lg font-bold tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                Be the first to know
              </h3>
              <p className="text-[13px] text-[#8B8FA5]">
                Get notified when new opportunities are announced.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="h-10 w-[240px] rounded-full border border-[#FFFFFF14] bg-[#0A0D16] px-4 text-[13px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none"
            />
            <button
              onClick={() => {
                if (!email) {
                  return;
                }
                toast.success("You'll be the first to know.");
                setEmail("");
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#3B82F6] px-5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]"
            >
              <IconBell size={16} />
              Notify me
            </button>
          </div>
        </m.div>
      </div>
    </div>
  );
}
