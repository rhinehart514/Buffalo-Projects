"use client";

import type { Builder, WeeklyMilestone } from "@/types/accelerator";

/**
 * Compute the current streak of consecutive weekly milestone submissions.
 * Weeks must be sequential (1, 2, 3...) with no gaps.
 */
function computeStreak(milestones: WeeklyMilestone[]): number {
  if (milestones.length === 0) {
    return 0;
  }
  const weeks = milestones.map((m) => m.week).sort((a, b) => a - b);
  let streak = 1;
  for (let i = weeks.length - 1; i > 0; i--) {
    if (weeks[i]! - weeks[i - 1]! === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

interface IdentityCardProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
  displayName: string;
}

export function IdentityCard({
  builder,
  milestones,
  displayName,
}: IdentityCardProps) {
  const isSolo = builder.mode === "solo";
  const trackLabel =
    builder.track === "builder" ? "Startup Builder" : "Operator Builder";
  const maxMilestones = 5;
  const progress =
    (Math.min(milestones.length, maxMilestones) / maxMilestones) * 100;
  const remaining = maxMilestones - milestones.length;
  const isComplete =
    builder.status === "completed" || milestones.length >= maxMilestones;
  const streak = computeStreak(milestones);
  const currentWeek = builder.currentWeek;
  const motivationText =
    milestones.length === 0
      ? "Submit your first milestone to get started"
      : isComplete
        ? isSolo
          ? `${milestones.length} milestones shipped`
          : "All 5 weeks complete — Demo Day ready"
        : isSolo
          ? `${milestones.length} milestone${milestones.length !== 1 ? "s" : ""} shipped`
          : `${milestones.length} shipped, ${remaining} to go`;

  return (
    <div className="shrink-0 border-b border-white/[0.06]">
      {/* Full-width progress bar */}
      <div
        className="h-1 bg-white/[0.04]"
        role="progressbar"
        aria-valuenow={milestones.length}
        aria-valuemin={0}
        aria-valuemax={maxMilestones}
        aria-label={
          isSolo
            ? `${milestones.length} milestones completed`
            : `${milestones.length} of 5 milestones completed`
        }
      >
        <div
          className={`h-full transition-all duration-500 ${isComplete ? "bg-emerald-500/60" : "bg-blue-500/60"}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Identity line */}
      <div className="flex items-center justify-between px-6 py-3 md:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="truncate text-sm font-semibold text-white">
            {displayName}
          </h1>
          <span className="text-xs text-white/40">&middot;</span>
          <span className="text-xs text-white/50">{trackLabel}</span>
          <span className="text-xs text-white/40">&middot;</span>
          <span className="text-xs text-white/50">
            {builder.status === "completed"
              ? "Complete"
              : isSolo
                ? "Solo Builder"
                : currentWeek
                  ? `Week ${currentWeek} of 5`
                  : "Builder"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {streak > 1 && (
            <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-400 md:inline">
              {streak}-week streak
            </span>
          )}
          <span className="hidden text-xs text-white/50 md:inline">
            {motivationText}
          </span>
          {milestones.length > 0 && (
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] ${
                isComplete
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400 font-medium"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              }`}
            >
              {isComplete
                ? "✓ Complete"
                : `${milestones.length} milestone${milestones.length !== 1 ? "s" : ""}`}
            </span>
          )}
          {builder.cohort && (
            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-blue-400">
              {builder.cohort}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
