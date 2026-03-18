"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { OpportunityCard } from "./components/OpportunityCard";
import { ProjectPreview } from "./components/ProjectPreview";
import { StatusBar } from "./components/StatusBar";
import { ThisWeek } from "./components/ThisWeek";
import { Timeline } from "./components/Timeline";

import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  WeeklyMilestone,
  Opportunity,
} from "@/types/accelerator";

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "dashboard"
  | "error";

export function DashboardScreen() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  // Fetch builder + milestones
  const fetchData = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        setViewState("not-signed-in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };

      const builderRes = await fetch("/api/builder", { headers });

      if (!builderRes.ok) {
        if (builderRes.status >= 500) {
          setViewState("error");
        } else {
          setViewState("not-builder");
        }
        return;
      }

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };

      if (!builderData.builder) {
        setViewState("not-builder");
        return;
      }

      setBuilder(builderData.builder);

      // Fetch milestones and opportunities independently — failures here
      // should NOT take down the entire dashboard
      const [milestonesRes, oppsRes] = await Promise.all([
        fetch("/api/builder/milestones", { headers }).catch(() => null),
        fetch("/api/opportunities", { headers }).catch(() => null),
      ]);

      if (milestonesRes?.ok) {
        const milestonesData = (await milestonesRes.json()) as {
          milestones: WeeklyMilestone[];
        };
        setMilestones(milestonesData.milestones ?? []);
      }

      if (oppsRes?.ok) {
        const oppsData = (await oppsRes.json()) as {
          opportunities: Opportunity[];
        };
        setOpportunities(oppsData.opportunities ?? []);
      }

      setViewState("dashboard");
    } catch {
      setViewState("error");
    }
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

      if (!res.ok) {
        toast.error("Couldn't submit your milestone. Please try again.");
        return;
      }
      const result = (await res.json()) as {
        completed?: boolean;
        currentWeek?: number;
      };
      if (result.completed) {
        toast.success("Program complete! Your proof page is live.");
      } else {
        toast.success(`Week ${builder.currentWeek} milestone submitted!`);
      }
      await fetchData();
    },
    [builder, fetchData],
  );

  // ── Error ───────────────────────────────────────────────────────
  if (viewState === "error") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-white/40">
            We couldn&apos;t load your dashboard. Please try again.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // ── Loading skeleton ────────────────────────────────────────────
  if (viewState === "loading") {
    return (
      <div className="flex flex-col text-white md:h-[calc(100vh-62px)] md:overflow-hidden">
        {/* StatusBar skeleton */}
        <div className="shrink-0 border-b border-white/[0.06]">
          <div className="h-1 bg-white/[0.04]" />
          <div className="flex items-center justify-between px-6 py-3 md:px-8">
            <div className="flex items-center gap-3">
              <div className="h-4 w-24 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-4 w-16 animate-pulse rounded bg-white/[0.06]" />
            </div>
            <div className="h-5 w-20 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
        </div>
        {/* Two-column skeleton */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1fr,340px]">
          <div className="space-y-6 p-6 md:p-8">
            <div className="h-48 animate-pulse rounded-xl bg-white/[0.03]" />
            <div className="h-32 animate-pulse rounded-xl bg-white/[0.03]" />
          </div>
          <div className="space-y-6 border-t border-white/[0.06] p-6 md:border-l md:border-t-0">
            <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />
            <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />
          </div>
        </div>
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
            className="text-sm text-white/50 hover:text-blue-400 transition-colors"
          >
            View curriculum →
          </Link>
        </div>
      </div>
    );
  }

  // ── Dashboard — guard against impossible state ────────────────
  if (!builder) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-white/40">
            Your builder profile couldn&apos;t be loaded.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const displayName =
    user?.displayName ||
    builder.name ||
    user?.email?.split("@")[0] ||
    "Builder";

  return (
    <div className="flex flex-col text-white selection:bg-blue-400/20 md:h-[calc(100vh-62px)] md:overflow-hidden">
      {/* Status bar — always visible */}
      <StatusBar
        builder={builder}
        milestones={milestones}
        displayName={displayName}
      />

      {/* Two-column mission control */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1fr,340px]">
        {/* LEFT: Workbench — what you do */}
        <div className="space-y-8 overflow-y-auto p-6 md:p-8">
          {/* This Week (the hero) */}
          <ThisWeek
            builder={builder}
            milestones={milestones}
            onSubmitMilestone={handleSubmitMilestone}
          />

          {/* Your Project (the artifact) */}
          <ProjectPreview builder={builder} milestones={milestones} />
        </div>

        {/* RIGHT: Context — what surrounds you */}
        <div className="space-y-8 overflow-y-auto border-t border-white/[0.06] bg-white/[0.01] p-6 md:border-l md:border-t-0 md:bg-transparent md:p-6">
          {/* Schedule */}
          <Timeline
            builder={builder}
            milestones={milestones}
            opportunities={opportunities}
          />

          {/* Community — opportunities reframed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                Around You
              </p>
              {opportunities.length > 3 && (
                <Link
                  href="/dashboard/opportunities"
                  className="text-[10px] text-white/50 hover:text-blue-400 transition-colors"
                >
                  View all →
                </Link>
              )}
            </div>
            {opportunities.length > 0 ? (
              <div className="space-y-2">
                {opportunities.slice(0, 3).map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    matchedTags={builder.tags.filter((t) =>
                      opp.tags.includes(t),
                    )}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] p-4">
                <p className="text-xs text-white/50">
                  No opportunities matched yet. Check back as new ones are
                  posted.
                </p>
              </div>
            )}
          </div>

          {/* Pod — compact */}
          <div className="space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
              Your Pod
            </p>
            {builder.podId ? (
              <Link
                href="/dashboard/pod"
                className="group flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] p-4 hover:border-blue-500/30 hover:bg-blue-500/[0.04] focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:outline-none transition-all"
              >
                <p className="text-xs text-white/50 group-hover:text-white/70 transition-colors">
                  View pod members & milestones
                </p>
                <span className="text-white/50 group-hover:text-blue-400/60 transition-colors">
                  →
                </span>
              </Link>
            ) : (
              <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] p-4">
                <p className="text-xs text-white/50">
                  You&apos;ll be matched with a pod of 4-6 builders soon.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
