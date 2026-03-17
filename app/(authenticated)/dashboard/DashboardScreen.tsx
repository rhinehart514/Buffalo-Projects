"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { IdentityCard } from "./components/IdentityCard";
import { OpportunityCard } from "./components/OpportunityCard";
import { ProjectPreview } from "./components/ProjectPreview";
import { ThisWeek } from "./components/ThisWeek";

import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  WeeklyMilestone,
  Opportunity,
} from "@/types/accelerator";

type ViewState = "loading" | "not-signed-in" | "not-builder" | "dashboard";

export function DashboardScreen() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  // Fetch builder + milestones
  const fetchData = useCallback(async () => {
    const { getAuth } = await import("firebase/auth");
    const firebaseAuth = getAuth();
    const currentUser = firebaseAuth.currentUser;
    if (!currentUser) {
      setViewState("not-signed-in");
      return;
    }

    const idToken = await currentUser.getIdToken();
    const headers = { Authorization: `Bearer ${idToken}` };

    const [builderRes, milestonesRes, oppsRes] = await Promise.all([
      fetch("/api/builder", { headers }),
      fetch("/api/builder/milestones", { headers }),
      fetch("/api/opportunities", { headers }),
    ]);

    const builderData = (await builderRes.json()) as {
      builder: Builder | null;
    };
    const milestonesData = (await milestonesRes.json()) as {
      milestones: WeeklyMilestone[];
    };
    const oppsData = (await oppsRes.json()) as { opportunities: Opportunity[] };

    if (!builderData.builder) {
      setViewState("not-builder");
      return;
    }

    setBuilder(builderData.builder);
    setMilestones(milestonesData.milestones ?? []);
    setOpportunities(oppsData.opportunities ?? []);
    setViewState("dashboard");
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setViewState("not-signed-in");
      return;
    }
    void fetchData();
  }, [user, authLoading, fetchData]);

  // Submit milestone
  const handleSubmitMilestone = useCallback(
    async (data: {
      shipped: string;
      learned: string;
      next: string;
      evidenceLinks: string[];
    }) => {
      if (!builder) {
        return;
      }
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ week: builder.currentWeek, ...data }),
      });

      if (res.ok) {
        await fetchData();
      }
    },
    [builder, fetchData],
  );

  // ── Loading ──────────────────────────────────────────────────────
  if (viewState === "loading") {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  // ── Not signed in ────────────────────────────────────────────────
  if (viewState === "not-signed-in") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">Sign in required</h1>
          <p className="mt-3 text-sm text-white/40">
            You need to be signed in to access your dashboard.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  // ── Not in a cohort — simple apply prompt ──────────────────────
  if (viewState === "not-builder") {
    return (
      <div className="px-6 md:px-12 lg:px-20 py-16 max-w-3xl space-y-8 text-white">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
            Welcome to Buffalo Projects
          </h1>
          <p className="mt-3 text-base text-white/40">
            A free 5-week builder accelerator. Ship something real, get
            accountability, present at Demo Day.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/apply"
            className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Apply for the next cohort
          </Link>
          <Link
            href="/curriculum"
            className="text-sm text-white/30 hover:text-blue-400 transition-colors"
          >
            View curriculum →
          </Link>
        </div>
      </div>
    );
  }

  // ── Dashboard — Three-zone home ────────────────────────────────
  if (!builder) {
    return null;
  }

  const displayName =
    user?.displayName ||
    builder.name ||
    user?.email?.split("@")[0] ||
    "Builder";

  return (
    <div className="text-white selection:bg-blue-400/20">
      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-3xl space-y-10">
        {/* Zone 1: Identity Card (the mirror) */}
        <IdentityCard
          builder={builder}
          milestones={milestones}
          displayName={displayName}
        />

        {/* Zone 2: This Week (the workbench) */}
        <ThisWeek
          builder={builder}
          milestones={milestones}
          onSubmitMilestone={handleSubmitMilestone}
        />

        {/* Zone 3: Your Project (the artifact) */}
        <ProjectPreview builder={builder} milestones={milestones} />

        {/* Pod — only if assigned */}
        {builder.podId && (
          <div className="space-y-3">
            <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
              Your Pod
            </p>
            <Link
              href="/dashboard/pod"
              className="group block rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-white/60 group-hover:text-white/80 transition-colors">
                  View your pod members and their milestones
                </p>
                <span className="text-white/20 group-hover:text-blue-400/60 transition-colors">
                  →
                </span>
              </div>
            </Link>
          </div>
        )}

        {/* Opportunities — only if matched */}
        {opportunities.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
                Opportunities
              </p>
              {opportunities.length > 2 && (
                <Link
                  href="/dashboard/opportunities"
                  className="text-xs text-white/25 hover:text-blue-400 transition-colors"
                >
                  View all →
                </Link>
              )}
            </div>
            <div className="space-y-3">
              {opportunities.slice(0, 2).map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  matchedTags={builder.tags.filter((t) => opp.tags.includes(t))}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

