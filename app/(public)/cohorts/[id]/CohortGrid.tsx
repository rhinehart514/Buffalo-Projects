"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { Track } from "@/types/accelerator";

interface CohortBuilder {
  handle: string;
  name: string;
  projectTitle: string;
  oneLiner: string | null;
  track: Track;
  tags: string[];
  avatarUrl: string | null;
  lastActiveAt: string;
}

type FilterTrack = "all" | Track;

function relativeActivity(date: string): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(date).getTime();
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) {
    return "Active today";
  }
  if (diffDays === 1) {
    return "Active yesterday";
  }
  if (diffDays < 7) {
    return `Active ${diffDays} days ago`;
  }
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 4) {
    return `Active ${diffWeeks}w ago`;
  }
  const diffMonths = Math.floor(diffDays / 30);
  return `Active ${diffMonths}mo ago`;
}

export function CohortGrid({ builders }: { builders: CohortBuilder[] }) {
  const [filter, setFilter] = useState<FilterTrack>("all");

  const filtered = useMemo(() => {
    if (filter === "all") {
      return builders;
    }
    return builders.filter((b) => b.track === filter);
  }, [builders, filter]);

  return (
    <div className="space-y-6">
      {/* Filter pills */}
      <div className="flex gap-2">
        {(["all", "builder", "operator"] as FilterTrack[]).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-all ${
              filter === t
                ? "border-blue-500/40 bg-blue-500 text-white"
                : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:border-white/20"
            }`}
          >
            {t === "all"
              ? "All"
              : t === "builder"
                ? "Startup Track"
                : "Operator Track"}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((b) => (
            <Link
              key={b.handle}
              href={`/b/${b.handle}`}
              className="group rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
            >
              {/* Avatar + Name */}
              <div className="flex items-center gap-3 mb-3">
                {b.avatarUrl ? (
                  <img
                    src={b.avatarUrl}
                    alt={b.name}
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full object-cover border border-white/[0.08]"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/20 text-sm font-bold text-blue-400">
                    {b.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {b.name}
                  </p>
                  <p className="text-xs text-white/50 truncate">
                    {b.oneLiner || b.projectTitle || "No project yet"}
                  </p>
                </div>
              </div>

              {/* Tags */}
              <div className="flex items-center gap-2 flex-wrap mb-3">
                {b.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-[10px] text-blue-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Activity */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-white/30">
                  {relativeActivity(b.lastActiveAt)}
                </span>
                <span className="text-xs text-white/30 group-hover:text-blue-400/50 transition-colors">
                  View proof &rarr;
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-12 text-center">
          <p className="text-sm text-white/50">
            No builders match this filter.
          </p>
        </div>
      )}
    </div>
  );
}
