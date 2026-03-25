"use client";

import { useAutoAnimate } from "@formkit/auto-animate/react";
import { m } from "framer-motion";
import Link from "next/link";
import { useQueryState } from "nuqs";
import { useMemo } from "react";

import { COHORT_START_LABEL } from "@/constants/cohort";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { useAuthStore } from "@/stores/authStore";
import type { BuilderMode, Track } from "@/types/accelerator";

function formatRelativeTime(date: Date | string | null | undefined): string {
  if (!date) {
    return "";
  }
  const now = Date.now();
  const then =
    typeof date === "string" ? new Date(date).getTime() : date.getTime();
  if (isNaN(then)) {
    return "";
  }
  const diffMs = now - then;
  if (diffMs < 0) {
    return "Active now";
  }
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) {
    return "Active now";
  }
  if (minutes < 60) {
    return `Active ${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `Active ${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `Active ${days}d ago`;
  }
  const months = Math.floor(days / 30);
  return `Active ${months}mo ago`;
}

interface PublicBuilder {
  handle: string;
  name: string;
  projectTitle: string;
  track: Track;
  tags: string[];
  avatarUrl: string | null;
  mode: BuilderMode;
  lastActiveAt: Date | string | null;
}

type FilterTrack = "all" | Track;

interface BuilderDirectoryProps {
  initialBuilders: PublicBuilder[];
}

export function BuilderDirectory({ initialBuilders }: BuilderDirectoryProps) {
  const { user } = useAuthStore();
  const isAuthenticated = !!user;
  const [filter, setFilter] = useQueryState("track", { defaultValue: "all" });
  const [search, setSearch] = useQueryState("q", { defaultValue: "" });
  const [gridParent] = useAutoAnimate();

  const filtered = useMemo(() => {
    let result = initialBuilders;

    if (filter !== "all") {
      result = result.filter((b) => b.track === filter);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.projectTitle.toLowerCase().includes(q) ||
          b.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }

    return result;
  }, [initialBuilders, filter, search]);

  // Pre-launch: show teaser instead of empty directory
  if (initialBuilders.length === 0 && !isAuthenticated) {
    return (
      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl mx-auto">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-foreground">
          Builders
        </h1>
        <p className="mt-3 text-base text-muted-foreground max-w-lg">
          People building things that matter.
        </p>

        <div className="mt-12 space-y-8">
          {/* What a proof page looks like */}
          <div className="rounded-xl border border-border bg-card p-8">
            <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider mb-4">
              What you get
            </p>
            <h2 className="text-xl font-semibold text-foreground">
              Every builder gets a proof page
            </h2>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-lg">
              A live page at buffaloprojects.com/b/you that shows what you
              shipped — your project, your milestones, vouches from people who
              witnessed your work. It builds itself as you go.
            </p>
            <div className="mt-6 rounded-lg border border-border bg-background p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-sm font-bold text-primary">
                  A
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Alex Chen
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Building: Local delivery platform
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] text-primary uppercase tracking-wider">
                  Startup
                </span>
                <span className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
                  React
                </span>
                <span className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
                  logistics
                </span>
              </div>
              <p className="text-xs text-foreground/30">
                3 milestones · 2 vouches · Live project
              </p>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Example proof page preview. Yours will be real.
            </p>
          </div>

          {/* Cohort CTA */}
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
            <p className="text-base text-foreground">
              Cohort 1 starts {COHORT_START_LABEL}.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              This page will fill up with builders and their proof pages.
            </p>
            <Link
              href="/signup"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
            >
              Be one of the first →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-foreground">
          Builders
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          People building things that matter.{" "}
          {initialBuilders.length > 0 && (
            <span className="text-foreground/30">
              {initialBuilders.length} builder
              {initialBuilders.length !== 1 ? "s" : ""}
            </span>
          )}
        </p>
      </div>

      {/* Filters — only show when there are builders */}
      {initialBuilders.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex gap-2">
            {(["all", "builder", "operator"] as FilterTrack[]).map((t) => (
              <button
                key={t}
                onClick={() => void setFilter(t)}
                className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-all ${
                  filter === t
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-border-hover"
                }`}
              >
                {t === "all" ? "All" : t === "builder" ? "Startup" : "Operator"}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => void setSearch(e.target.value)}
            placeholder="Search by name, project, or tag..."
            className="h-9 rounded-lg border border-border bg-input px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 sm:max-w-xs"
          />
        </div>
      )}

      {/* Grid */}
      {filtered.length > 0 ? (
        <m.div
          ref={gridParent}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {filtered.map((b) => (
            <m.div
              key={b.handle}
              variants={staggerItem}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <Link
                href={`/b/${b.handle}`}
                className="group block rounded-xl border border-border bg-card p-5 hover:border-primary/30 hover:bg-primary/[0.04] transition-all"
              >
                <div className="flex items-center gap-3 mb-3">
                  {b.avatarUrl ? (
                    <img
                      src={b.avatarUrl}
                      alt={b.name}
                      width={36}
                      height={36}
                      className="h-9 w-9 rounded-full object-cover border border-border"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-sm font-bold text-primary">
                      {b.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {b.name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {b.projectTitle || "No project yet"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] text-primary uppercase tracking-wider">
                    {b.track === "builder" ? "Startup" : "Operator"}
                  </span>
                  {b.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-xs text-foreground/30 group-hover:text-primary/50 transition-colors">
                    View proof →
                  </p>
                  {b.lastActiveAt && (
                    <p className="text-[10px] text-muted-foreground">
                      {formatRelativeTime(b.lastActiveAt)}
                    </p>
                  )}
                </div>
              </Link>
            </m.div>
          ))}
        </m.div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-sm text-muted-foreground">
            {initialBuilders.length === 0
              ? "Be the first builder."
              : "No builders match your search."}
          </p>
          {initialBuilders.length === 0 && (
            <Link
              href="/dashboard"
              className="mt-4 inline-flex items-center rounded-full bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors no-underline"
            >
              Start your proof page &rarr;
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
