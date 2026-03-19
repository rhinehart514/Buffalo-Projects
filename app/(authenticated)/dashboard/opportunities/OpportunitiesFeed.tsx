"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { OpportunityCard } from "../components/OpportunityCard";

import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

type FilterType = "all" | Opportunity["type"];

export function OpportunitiesFeed() {
  const { user, loading: authLoading } = useAuthStore();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [builderTags, setBuilderTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");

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

  const filtered =
    filter === "all"
      ? opportunities
      : opportunities.filter((o) => o.type === filter);

  const types: FilterType[] = [
    "all",
    "internship",
    "job",
    "grant",
    "mentorship",
    "event",
    "resource",
    "collaboration",
  ];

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
            Opportunities
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            Opportunities
          </h1>
          <p className="mt-2 text-sm text-white/40">
            Internships, jobs, grants, and more from the community
          </p>
        </div>

        {/* Type filter */}
        <div className="flex flex-wrap gap-2">
          {types.map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                filter === type
                  ? "border-blue-500/40 bg-blue-500/10 text-blue-400"
                  : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:text-white/70"
              }`}
            >
              {type === "all" ? "All" : type}
            </button>
          ))}
        </div>

        {/* Feed */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-8 text-center">
            <p className="text-sm text-white/50">
              {opportunities.length === 0
                ? "No opportunities available yet. Check back soon."
                : "No opportunities match this filter."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                matchedTags={opp.tags?.filter((t) => builderTags.includes(t))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
