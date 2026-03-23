"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useAuthStore } from "@/stores/authStore";
import type { BuilderMode, Track } from "@/types/accelerator";

interface PublicBuilder {
  handle: string;
  name: string;
  projectTitle: string;
  track: Track;
  tags: string[];
  avatarUrl: string | null;
  mode: BuilderMode;
}

type FilterTrack = "all" | Track;

interface BuilderDirectoryProps {
  initialBuilders: PublicBuilder[];
}

export function BuilderDirectory({ initialBuilders }: BuilderDirectoryProps) {
  const { user } = useAuthStore();
  const isAuthenticated = !!user;
  const [filter, setFilter] = useState<FilterTrack>("all");
  const [search, setSearch] = useState("");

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

  return (
    <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white">
          Builders
        </h1>
        <p className="mt-3 text-base text-white/50">
          People building things that matter.{" "}
          <span className="text-white/30">
            {initialBuilders.length} builder
            {initialBuilders.length !== 1 ? "s" : ""}
          </span>
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-2">
          {(["all", "builder", "operator"] as FilterTrack[]).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-all ${
                filter === t
                  ? "border-blue-500/40 bg-blue-500/15 text-blue-400"
                  : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:border-white/20"
              }`}
            >
              {t === "all" ? "All" : t === "builder" ? "Startup" : "Operator"}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, project, or tag..."
          className="h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 sm:max-w-xs"
        />
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((b) => (
            <Link
              key={b.handle}
              href={`/b/${b.handle}`}
              className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
            >
              <div className="flex items-center gap-3 mb-3">
                {b.avatarUrl ? (
                  <img
                    src={b.avatarUrl}
                    alt={b.name}
                    width={36}
                    height={36}
                    className="h-9 w-9 rounded-full object-cover border border-white/[0.08]"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/20 text-sm font-bold text-blue-400">
                    {b.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {b.name}
                  </p>
                  <p className="text-xs text-white/40 truncate">
                    {b.projectTitle || "No project yet"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-400 uppercase tracking-wider">
                  {b.track === "builder" ? "Startup" : "Operator"}
                </span>
                {b.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 text-[10px] text-white/50"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <p className="mt-3 text-xs text-white/30 group-hover:text-blue-400/50 transition-colors">
                View proof →
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-12 text-center">
          {initialBuilders.length === 0 ? (
            <>
              <p className="text-base text-white/50">No builders here yet.</p>
              <p className="mt-2 text-sm text-white/30">
                {isAuthenticated
                  ? "Builders will appear here once the first cohort starts."
                  : "Sign up now to be one of the first."}
              </p>
              {!isAuthenticated && (
                <Link
                  href="/signup"
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
                >
                  Start building →
                </Link>
              )}
            </>
          ) : (
            <p className="text-sm text-white/50">
              No builders match your search.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
