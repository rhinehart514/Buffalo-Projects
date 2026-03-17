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
import { WEEK_CURRICULUM } from "@/types/accelerator";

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
      <div className="flex min-h-screen items-center justify-center bg-[#09090b]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
      </div>
    );
  }

  // ── Not signed in ────────────────────────────────────────────────
  if (viewState === "not-signed-in") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-6">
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

  // ── Not in a cohort — value-first landing, not a dead end ──────
  if (viewState === "not-builder") {
    return (
      <div className="min-h-screen bg-[#09090b] text-white">
        <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
          <Link
            href="/"
            className="text-sm font-mono text-white/30 tracking-wider hover:text-white/50 transition-colors"
          >
            Buffalo Projects
          </Link>
          <span className="text-sm text-white/40">{user?.email}</span>
        </nav>

        <div className="px-6 md:px-12 lg:px-20 py-16 max-w-3xl space-y-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              Welcome to Buffalo Projects
            </h1>
            <p className="mt-3 text-base text-white/40">
              A free 5-week builder accelerator. Ship something real, get
              accountability, present at Demo Day.
            </p>
          </div>

          {/* What builders work on */}
          <div className="space-y-4">
            <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
              What you&apos;ll build
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5">
                <p className="text-sm font-medium text-blue-400">
                  Startup Builder Track
                </p>
                <p className="mt-1.5 text-xs text-white/35 leading-relaxed">
                  Ship a product, get first users, pitch at Demo Day. For
                  founders and aspiring founders.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5">
                <p className="text-sm font-medium text-blue-400">
                  Operator Builder Track
                </p>
                <p className="mt-1.5 text-xs text-white/35 leading-relaxed">
                  Learn AI tools, build a portfolio project, showcase your
                  skills. For operators and career changers.
                </p>
              </div>
            </div>
          </div>

          {/* Curriculum preview */}
          <div className="space-y-4">
            <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
              5-week curriculum
            </p>
            <div className="space-y-2">
              {([1, 2, 3, 4, 5] as const).map((week) => {
                const curr = WEEK_CURRICULUM[week].builder;
                return (
                  <div
                    key={week}
                    className="flex items-baseline gap-4 py-2 border-b border-white/[0.04] last:border-0"
                  >
                    <span className="text-[10px] font-mono text-white/15 w-10 shrink-0">
                      Wk {week}
                    </span>
                    <div>
                      <p className="text-sm text-white/60">{curr.title}</p>
                      <p className="text-xs text-white/25">{curr.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CTA */}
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
              View full curriculum →
            </Link>
          </div>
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
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      {/* Nav */}
      <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
        <Link
          href="/"
          className="text-sm font-mono text-white/30 tracking-wider hover:text-white/50 transition-colors"
        >
          Buffalo Projects
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm text-white/40">{builder.email}</span>
        </div>
      </nav>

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
