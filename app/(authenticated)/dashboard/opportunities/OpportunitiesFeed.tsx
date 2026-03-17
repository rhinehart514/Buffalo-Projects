"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { OpportunityCard } from "../components/OpportunityCard";

import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

type FilterType = "all" | Opportunity["type"];

export function OpportunitiesFeed() {
  const { user, loading: authLoading } = useAuthStore();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");

  const fetchOpportunities = useCallback(async () => {
    const { getAuth } = await import("firebase/auth");
    const currentUser = getAuth().currentUser;
    if (!currentUser) {
      return;
    }

    const idToken = await currentUser.getIdToken();
    const res = await fetch("/api/opportunities", {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = (await res.json()) as { opportunities: Opportunity[] };
    setOpportunities(data.opportunities ?? []);
    setLoading(false);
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
      <div className="flex min-h-screen items-center justify-center bg-[#09090b]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
        <Link
          href="/dashboard"
          className="text-sm text-white/30 hover:text-white/50 transition-colors"
        >
          ← Dashboard
        </Link>
        <span className="text-sm font-mono text-white/20">
          Buffalo Projects
        </span>
      </nav>

      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-3xl space-y-8">
        <div>
          <p className="text-xs font-mono text-blue-400/70 uppercase tracking-wider mb-2">
            Opportunities
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-white">
            Matched for you
          </h1>
          <p className="mt-2 text-sm text-white/40">
            Based on your project tags and interests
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
                  : "border-white/[0.08] bg-white/[0.02] text-white/30 hover:text-white/50"
              }`}
            >
              {type === "all" ? "All" : type}
            </button>
          ))}
        </div>

        {/* Feed */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-8 text-center">
            <p className="text-sm text-white/30">
              {opportunities.length === 0
                ? "No opportunities available yet. Check back soon."
                : "No opportunities match this filter."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
