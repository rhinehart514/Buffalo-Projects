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
    <div className="shrink-0 border-b border-border">
      {/* Full-width progress bar */}
      <div
        className="h-1 bg-secondary"
        role="progressbar"
        aria-valuenow={currentWeek ?? milestones.length}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-label="Program progress"
      >
        <div
          className={`h-full transition-all duration-500 ${isComplete ? "bg-success/60" : "bg-primary/60"}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Identity line */}
      <div className="flex items-center justify-between px-6 py-3 md:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="truncate text-sm font-semibold text-foreground">
            {displayName}
          </h1>
          <span className="text-xs text-muted-foreground">&middot;</span>
          <span className="text-xs text-muted-foreground">{trackLabel}</span>
          <span className="text-xs text-muted-foreground">&middot;</span>
          <span className="text-xs text-muted-foreground">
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
            <span className="hidden rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[10px] text-warning md:inline">
              {streak}-week streak
            </span>
          )}
          <span className="hidden text-xs text-muted-foreground md:inline">
            {motivationText}
          </span>
          {milestones.length > 0 && (
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] ${
                isComplete
                  ? "border-success/40 bg-success/15 text-success font-medium"
                  : "border-success/30 bg-success/10 text-success"
              }`}
            >
              {isComplete
                ? "✓ Complete"
                : `${milestones.length} milestone${milestones.length !== 1 ? "s" : ""}`}
            </span>
          )}
          {builder.cohort && (
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-primary">
              {builder.cohort}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
