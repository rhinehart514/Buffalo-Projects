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
                ? "border-primary/40 bg-primary text-foreground"
                : "border-border bg-card text-muted-foreground hover:border-border-hover"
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
              className="group rounded-xl border border-border bg-card p-4 hover:border-primary/30 hover:bg-primary/[0.04] transition-all"
            >
              {/* Avatar + Name */}
              <div className="flex items-center gap-3 mb-3">
                {b.avatarUrl ? (
                  <img
                    src={b.avatarUrl}
                    alt={b.name}
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full object-cover border border-border"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-sm font-bold text-primary">
                    {b.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {b.name}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {b.oneLiner || b.projectTitle || "No project yet"}
                  </p>
                </div>
              </div>

              {/* Tags */}
              <div className="flex items-center gap-2 flex-wrap mb-3">
                {b.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] text-primary"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Activity */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-foreground/30">
                  {relativeActivity(b.lastActiveAt)}
                </span>
                <span className="text-xs text-foreground/30 group-hover:text-primary/50 transition-colors">
                  View proof &rarr;
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-sm text-muted-foreground">
            No builders match this filter.
          </p>
        </div>
      )}
    </div>
  );
}
