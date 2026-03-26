"use client";

import { useState } from "react";
import Link from "next/link";
import { IconExternalLink, IconPencil } from "@tabler/icons-react";

import { MilestoneForm } from "../components/MilestoneForm";
import { useDashboardData } from "../hooks/useDashboardData";

import { PageShell } from "@/components/page-shell";

import type { Week, WeeklyMilestone } from "@/types/accelerator";

export function LogWorkScreen() {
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

  const sortedMilestones = [...milestones].sort((a, b) => b.week - a.week);
  const allWeeksComplete = milestones.length >= 5;

  const milestoneSubtitle =
    milestones.length === 0
      ? "Start building your proof page with your first entry."
      : `${milestones.length} milestone${milestones.length !== 1 ? "s" : ""} logged`;

  return (
    <PageShell
      title="Log Work"
      subtitle={milestoneSubtitle}
      maxWidth="3xl"
    >
      <div className="space-y-8">
        {/* ── Streak indicator ────────────────────────────────────── */}
        {milestones.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {Array.from({ length: Math.min(milestones.length, 10) }).map(
                (_, i) => (
                  <div
                    key={i}
                    className="h-2 w-6 rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                  />
                ),
              )}
              {milestones.length < 10 &&
                Array.from({ length: 10 - milestones.length }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="h-2 w-6 rounded-full bg-border"
                  />
                ))}
            </div>
            <span className="text-xs text-muted-foreground font-medium">
              {milestones.length} of 10
            </span>
          </div>
        )}

        {/* ── Hero: Milestone Form ────────────────────────────────── */}
        {!allWeeksComplete && (
          <MilestoneForm
            week={currentWeek}
            track={builder.track}
            onSubmit={handleSubmitMilestone}
          />
        )}

        {allWeeksComplete && (
          <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/5 to-green-500/5 p-6 text-center">
            <p className="text-sm font-semibold text-foreground">
              All 5 milestones complete
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your proof page is building itself. Edit past entries below.
            </p>
          </div>
        )}

        {/* ── Milestone History ────────────────────────────────────── */}
        {sortedMilestones.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
              Your Timeline
            </h2>

            <div className="relative space-y-4">
              {/* Timeline connector line */}
              {sortedMilestones.length > 1 && (
                <div className="absolute left-[19px] top-6 bottom-6 w-px bg-gradient-to-b from-blue-500/30 via-violet-500/20 to-transparent" />
              )}

              {sortedMilestones.map((milestone, index) => (
                <div key={milestone.id} className="relative flex gap-4">
                  {/* Timeline dot */}
                  <div className="relative z-10 mt-5 flex h-[10px] w-[10px] shrink-0 items-center justify-center">
                    <div
                      className={`h-2.5 w-2.5 rounded-full ${
                        index === 0
                          ? "bg-gradient-to-br from-blue-500 to-violet-500 ring-4 ring-blue-500/10"
                          : "bg-muted-foreground/30"
                      }`}
                    />
                  </div>

                  {/* Card */}
                  <div className="flex-1">
                    <MilestoneCard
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
                  </div>
                </div>
              ))}
            </div>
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
    <div className="rounded-xl border border-border bg-card p-5 space-y-3 hover:border-foreground/10 transition-colors">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Milestone {milestone.week}
        </span>
        <button
          onClick={onStartEdit}
          className="flex items-center gap-1 rounded-full border border-transparent px-3 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
        >
          <IconPencil size={12} />
          Edit
        </button>
      </div>

      {/* Shipped */}
      <div>
        <p className="text-[10px] font-semibold text-blue-400/70 uppercase tracking-widest mb-1">
          Shipped
        </p>
        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
          {milestone.shipped}
        </p>
      </div>

      {/* Learned */}
      <div>
        <p className="text-[10px] font-semibold text-violet-400/70 uppercase tracking-widest mb-1">
          Learned
        </p>
        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
          {milestone.learned}
        </p>
      </div>

      {/* What's next */}
      <div>
        <p className="text-[10px] font-semibold text-emerald-400/70 uppercase tracking-widest mb-1">
          Next
        </p>
        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
          {milestone.next}
        </p>
      </div>

      {/* Evidence links */}
      {milestone.evidenceLinks && milestone.evidenceLinks.length > 0 && (
        <div className="pt-1">
          <div className="flex flex-wrap gap-2">
            {milestone.evidenceLinks.map((url) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 border border-primary/15 px-3 py-1 text-xs text-primary/80 hover:text-primary hover:border-primary/30 transition-all"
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
