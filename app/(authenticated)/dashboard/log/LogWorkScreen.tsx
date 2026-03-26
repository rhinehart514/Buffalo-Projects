"use client";

import { useState } from "react";
import Link from "next/link";
import {
  IconExternalLink,
  IconPencil,
} from "@tabler/icons-react";

import { MilestoneForm } from "../components/MilestoneForm";
import { useDashboardData } from "../hooks/useDashboardData";

import { PageShell } from "@/components/page-shell";
import { useAuthStore } from "@/stores/authStore";
import type { Week, WeeklyMilestone } from "@/types/accelerator";

export function LogWorkScreen() {
  const { user } = useAuthStore();

  const {
    viewState,
    setViewState,
    builder,
    milestones,
    fetchData,
    handleSubmitMilestone,
    handleUpdateMilestone,
  } = useDashboardData();

  const [editingWeek, setEditingWeek] = useState<Week | null>(null);

  // ── Loading ──────────────────────────────────────────────────────
  if (viewState === "loading") {
    return (
      <PageShell title="Log Work" maxWidth="3xl">
        <div className="space-y-4">
          <div className="h-64 animate-pulse rounded-xl bg-input" />
          <div className="h-32 animate-pulse rounded-xl bg-input" />
          <div className="h-32 animate-pulse rounded-xl bg-input" />
        </div>
      </PageShell>
    );
  }

  // ── Not signed in ────────────────────────────────────────────────
  if (viewState === "not-signed-in") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You need to be signed in to log work.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  // ── Error ────────────────────────────────────────────────────────
  if (viewState === "error" || !builder) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            We couldn&apos;t load your data. Please try again.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // ── Not a builder (shouldn't happen if routed correctly) ─────────
  if (viewState === "not-builder") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            No builder profile
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You need to create a builder profile first.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const currentWeek = (
    builder.mode === "solo"
      ? Math.min(milestones.length + 1, 5)
      : (builder.currentWeek ?? 1)
  ) as Week;

  const displayName =
    user?.displayName ||
    builder.name ||
    user?.email?.split("@")[0] ||
    "Builder";

  const sortedMilestones = [...milestones].sort((a, b) => b.week - a.week);
  const allWeeksComplete = milestones.length >= 5;

  return (
    <PageShell
      title="Log Work"
      subtitle={`Week ${currentWeek} of 5 — ${displayName}`}
      maxWidth="3xl"
    >
      <div className="space-y-8">
        {/* ── Hero: Milestone Form ────────────────────────────────── */}
        {!allWeeksComplete && (
          <MilestoneForm
            week={currentWeek}
            track={builder.track}
            onSubmit={handleSubmitMilestone}
          />
        )}

        {allWeeksComplete && (
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 text-center">
            <p className="text-sm font-medium text-foreground">
              All 5 weeks complete. You did it.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              You can still edit past milestones below.
            </p>
          </div>
        )}

        {/* ── Milestone History ────────────────────────────────────── */}
        {sortedMilestones.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Milestone History
            </h2>

            {sortedMilestones.map((milestone) => (
              <MilestoneCard
                key={milestone.id}
                milestone={milestone}
                isEditing={editingWeek === milestone.week}
                track={builder.track}
                onStartEdit={() => setEditingWeek(milestone.week)}
                onCancelEdit={() => setEditingWeek(null)}
                onUpdate={async (data) => {
                  await handleUpdateMilestone(milestone.week, data);
                  setEditingWeek(null);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

// ── Milestone Card ──────────────────────────────────────────────────

interface MilestoneCardProps {
  milestone: WeeklyMilestone;
  isEditing: boolean;
  track: "builder" | "operator";
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onUpdate: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void>;
}

function MilestoneCard({
  milestone,
  isEditing,
  track,
  onStartEdit,
  onCancelEdit,
  onUpdate,
}: MilestoneCardProps) {
  if (isEditing) {
    return (
      <MilestoneForm
        week={milestone.week}
        track={track}
        onSubmit={onUpdate}
        initialValues={{
          shipped: milestone.shipped,
          learned: milestone.learned,
          next: milestone.next,
          evidenceLinks: milestone.evidenceLinks ?? [],
        }}
        submitLabel={`Update Week ${milestone.week}`}
        onCancelEdit={onCancelEdit}
      />
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-semibold text-primary">
          Week {milestone.week}
        </span>
        <button
          onClick={onStartEdit}
          className="flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-colors"
        >
          <IconPencil size={12} />
          Edit
        </button>
      </div>

      {/* Shipped */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1">
          Shipped
        </p>
        <p className="text-sm text-foreground whitespace-pre-wrap">
          {milestone.shipped}
        </p>
      </div>

      {/* Learned */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1">
          Learned
        </p>
        <p className="text-sm text-foreground whitespace-pre-wrap">
          {milestone.learned}
        </p>
      </div>

      {/* What's next */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1">
          What&apos;s next
        </p>
        <p className="text-sm text-foreground whitespace-pre-wrap">
          {milestone.next}
        </p>
      </div>

      {/* Evidence links */}
      {milestone.evidenceLinks && milestone.evidenceLinks.length > 0 && (
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            Evidence
          </p>
          <div className="flex flex-wrap gap-2">
            {milestone.evidenceLinks.map((url) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-secondary border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {(() => {
                  try {
                    return new URL(url).hostname;
                  } catch {
                    return url;
                  }
                })()}
                <IconExternalLink size={10} />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
