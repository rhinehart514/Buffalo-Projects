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
  const trackLabel =
    builder.track === "builder" ? "Builder" : "Impact Builder";
  const progress = Math.min(milestones.length * 20, 100);
  const streak = computeStreak(milestones);
  const motivationText =
    milestones.length === 0
      ? "Submit your first milestone to get started"
      : `${milestones.length} milestone${milestones.length !== 1 ? "s" : ""} shipped`;

  return (
    <div className="shrink-0 border-b border-border">
      {/* Full-width progress bar */}
      <div
        className="h-1 bg-secondary"
        role="progressbar"
        aria-valuenow={milestones.length}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-label="Milestone progress"
      >
        <div
          className={`h-full transition-all duration-500 ${progress >= 100 ? "bg-success/60" : "bg-primary/60"}`}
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
            {builder.cohort ?? "Builder"}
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
            <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10px] text-success">
              {milestones.length} milestone{milestones.length !== 1 ? "s" : ""}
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
