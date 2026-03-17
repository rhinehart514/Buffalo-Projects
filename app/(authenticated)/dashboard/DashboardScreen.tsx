"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { MilestoneForm } from "./components/MilestoneForm";
import { OpportunityCard } from "./components/OpportunityCard";
import { ProjectCard } from "./components/ProjectCard";
import { WeekProgress } from "./components/WeekProgress";

import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Builder, Week, WeeklyMilestone, Opportunity } from "@/types/accelerator";
import { WEEK_PROMPTS } from "@/types/accelerator";

type ViewState = "loading" | "not-signed-in" | "not-builder" | "dashboard";

export function DashboardScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const createWorkspace = useWorkspaceStore((s) => s.createWorkspace);

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [milestones, setMilestones] = useState<WeeklyMilestone[]>([]);
  const [expandedWeek, setExpandedWeek] = useState<Week | null>(null);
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

    const builderData = (await builderRes.json()) as { builder: Builder | null };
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

  // Create workspace
  const handleCreateWorkspace = useCallback(async () => {
    if (!builder) {
      return;
    }
    const workspace = await createWorkspace({
      projectName: builder.projectTitle || "My Project",
      description: builder.projectDescription,
      tags: builder.tags,
    });

    // Update builder's workspaceCode via Firestore client SDK
    const { getFirestore, doc, updateDoc } = await import("firebase/firestore");
    const db = getFirestore();
    await updateDoc(doc(db, "builders", builder.uid), {
      workspaceCode: workspace.code,
    });

    window.location.href = `/edit/${workspace.code}`;
  }, [builder, createWorkspace]);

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

  // ── Not in a cohort ──────────────────────────────────────────────
  if (viewState === "not-builder") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">
            Welcome to Buffalo Projects
          </h1>
          <p className="mt-3 text-sm text-white/40">
            You&apos;re signed in, but you&apos;re not part of a cohort yet.
            Apply to join the next one.
          </p>
          <Link
            href="/apply"
            className="mt-6 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Apply to join
          </Link>
        </div>
      </div>
    );
  }

  // ── Dashboard ────────────────────────────────────────────────────
  if (!builder) {
    return null;
  }

  const displayName =
    user?.displayName || builder.name || user?.email?.split("@")[0] || "Builder";
  const currentWeekMilestone = milestones.find(
    (m) => m.week === builder.currentWeek,
  );
  const trackLabel = builder.track === "builder" ? "Builder" : "Operator";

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
        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-3">
            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-medium text-blue-400 uppercase tracking-wider">
              {trackLabel} Track
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-medium text-white/30 uppercase tracking-wider">
              {builder.cohort}
            </span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
            Hey, {displayName}.
          </h1>
        </div>

        {/* Week Progress */}
        <WeekProgress
          currentWeek={builder.currentWeek}
          track={builder.track}
          milestones={milestones}
          onWeekClick={(week) =>
            setExpandedWeek(expandedWeek === week ? null : week)
          }
        />

        {/* Expanded completed milestone */}
        {expandedWeek && (
          <CompletedMilestone
            milestone={milestones.find((m) => m.week === expandedWeek)!}
            track={builder.track}
            onClose={() => setExpandedWeek(null)}
          />
        )}

        {/* Current week milestone form or submitted view */}
        {currentWeekMilestone ? (
          <SubmittedMilestone
            milestone={currentWeekMilestone}
            track={builder.track}
          />
        ) : (
          <MilestoneForm
            week={builder.currentWeek}
            track={builder.track}
            onSubmit={handleSubmitMilestone}
          />
        )}

        {/* Project Card */}
        <div className="space-y-3">
          <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
            Your Project
          </p>
          <ProjectCard
            builder={builder}
            onCreateWorkspace={handleCreateWorkspace}
          />
        </div>

        {/* Pod Card */}
        <div className="space-y-3">
          <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
            Your Pod
          </p>
          {builder.podId ? (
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
          ) : (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-6 text-center">
              <p className="text-sm text-white/30">
                Pod assignment coming soon
              </p>
            </div>
          )}
        </div>

        {/* Opportunities */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
              Opportunities
            </p>
            {opportunities.length > 3 && (
              <Link
                href="/dashboard/opportunities"
                className="text-xs text-white/25 hover:text-blue-400 transition-colors"
              >
                View all →
              </Link>
            )}
          </div>
          {opportunities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01] p-6 text-center">
              <p className="text-sm text-white/30">
                No opportunities matched yet. Add tags to your project to get
                matched.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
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
          )}
        </div>
      </div>
    </div>
  );
}

// ── Submitted milestone (readonly) ──────────────────────────────────

function SubmittedMilestone({
  milestone,
  track,
}: {
  milestone: WeeklyMilestone;
  track: Builder["track"];
}) {
  const prompt = WEEK_PROMPTS[milestone.week][track];

  return (
    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.03] p-6 space-y-4">
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] text-emerald-400 font-bold">
          ✓
        </span>
        <p className="text-xs font-mono text-emerald-400/70 uppercase tracking-wider">
          Week {milestone.week} — {prompt.title}
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <p className="text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
            Shipped
          </p>
          <p className="text-sm text-white/70">{milestone.shipped}</p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
            Learned
          </p>
          <p className="text-sm text-white/70">{milestone.learned}</p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
            Next
          </p>
          <p className="text-sm text-white/70">{milestone.next}</p>
        </div>
      </div>

      {milestone.evidenceLinks && milestone.evidenceLinks.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {milestone.evidenceLinks.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-xs text-blue-400/70 hover:text-blue-400 transition-colors"
            >
              {new URL(url).hostname} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Completed milestone (expandable from week progress) ─────────────

function CompletedMilestone({
  milestone,
  track,
  onClose,
}: {
  milestone: WeeklyMilestone;
  track: Builder["track"];
  onClose: () => void;
}) {
  const prompt = WEEK_PROMPTS[milestone.week][track];

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-mono text-white/40 uppercase tracking-wider">
          Week {milestone.week} — {prompt.title}
        </p>
        <button
          onClick={onClose}
          className="text-xs text-white/25 hover:text-white/50 transition-colors"
        >
          Close
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <p className="text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
            Shipped
          </p>
          <p className="text-sm text-white/60">{milestone.shipped}</p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
            Learned
          </p>
          <p className="text-sm text-white/60">{milestone.learned}</p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
            Next
          </p>
          <p className="text-sm text-white/60">{milestone.next}</p>
        </div>
      </div>
    </div>
  );
}
