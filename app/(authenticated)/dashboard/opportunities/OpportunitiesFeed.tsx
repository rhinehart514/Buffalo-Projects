"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { OpportunityCard } from "../components/OpportunityCard";

import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

type FilterType = "all" | Opportunity["type"];

const PAGE_SIZE = 20;

const TYPES: FilterType[] = [
  "all",
  "internship",
  "job",
  "grant",
  "mentorship",
  "event",
  "resource",
  "collaboration",
];

export function OpportunitiesFeed() {
  const { user, loading: authLoading } = useAuthStore();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [builderTags, setBuilderTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const fetchOpportunities = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/opportunities", {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: controller.signal,
      });

      if (!res.ok) {
        toast.error("Couldn\u2019t load opportunities.");
        setLoading(false);
        return;
      }

      const data = (await res.json()) as {
        opportunities: Opportunity[];
        builderTags?: string[];
      };
      setOpportunities(data.opportunities ?? []);
      setBuilderTags(data.builderTags ?? []);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Opportunities took too long to load.");
      } else {
        toast.error("Couldn\u2019t load opportunities.");
      }
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }
    void fetchOpportunities();
  }, [user, authLoading, fetchOpportunities]);

  // Reset page when filter or search changes
  useEffect(() => {
    setPage(1);
  }, [filter, search]);

  const filtered = useMemo(() => {
    let result = opportunities;
    if (filter !== "all") {
      result = result.filter((o) => o.type === filter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.description.toLowerCase().includes(q) ||
          o.organization?.toLowerCase().includes(q) ||
          o.tags?.some((t) => t.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [opportunities, filter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  return (
    <div className="text-white selection:bg-blue-400/20">
      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-3xl space-y-8">
        <div>
          <p className="text-xs font-mono text-blue-400/70 uppercase tracking-wider mb-2">
            Matched for you
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            Opportunities
          </h1>
          <p className="mt-2 text-sm text-white/40">
            Matched by your project tags. Highlighted tags show why each
            opportunity was surfaced for you.
          </p>
        </div>

        {/* Search + Type filter */}
        <div className="space-y-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search opportunities..."
            aria-label="Search opportunities"
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
          />
          <div className="flex flex-wrap gap-2">
            {TYPES.map((type) => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  filter === type
                    ? "border-blue-500/40 bg-blue-500/10 text-blue-400"
                    : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:text-white/70"
                }`}
              >
                {type === "all" ? `All (${opportunities.length})` : type}
              </button>
            ))}
          </div>
        </div>

        {/* Feed */}
        {paged.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-8 text-center">
            <p className="text-sm text-white/50">
              {opportunities.length === 0
                ? "No opportunities matched your tags yet. Check back soon."
                : search.trim()
                  ? `No results for "${search}".`
                  : "No opportunities match this filter."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {paged.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                matchedTags={opp.tags?.filter((t) => builderTags.includes(t))}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-white/50 hover:text-white transition-colors disabled:opacity-30"
            >
              ← Prev
            </button>
            <span className="text-xs text-white/40">
              {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-white/50 hover:text-white transition-colors disabled:opacity-30"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
