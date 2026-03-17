"use client";

import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";

interface IdentityCardProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
  displayName: string;
}

function computeStreak(
  milestones: WeeklyMilestone[],
  currentWeek: Week,
): number {
  const completedWeeks = new Set(milestones.map((m) => m.week));
  let streak = 0;
  for (let w = currentWeek; w >= 1; w--) {
    if (completedWeeks.has(w)) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function IdentityCard({
  builder,
  milestones,
  displayName,
}: IdentityCardProps) {
  const trackLabel = builder.track === "builder" ? "Startup Builder" : "Operator Builder";
  const streak = computeStreak(milestones, builder.currentWeek);
  const milestonesSubmitted = milestones.length;

  return (
    <div className="space-y-4">
      {/* Badges */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-medium text-blue-400 uppercase tracking-wider">
          {trackLabel}
        </span>
        <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-medium text-white/30 uppercase tracking-wider">
          {builder.cohort}
        </span>
        {streak > 0 && (
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-medium text-amber-400 tracking-wider">
            {streak}-week streak
          </span>
        )}
      </div>

      {/* Name + project */}
      <div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
          {displayName}
        </h1>
        {builder.projectTitle && (
          <p className="mt-1.5 text-base text-white/40">
            {builder.projectTitle}
          </p>
        )}
      </div>

      {/* Stats line */}
      <p className="text-xs text-white/25">
        Week {builder.currentWeek} of 5
        {milestonesSubmitted > 0 && (
          <span>
            {" · "}
            {milestonesSubmitted} milestone{milestonesSubmitted !== 1 ? "s" : ""} submitted
          </span>
        )}
      </p>

      {/* Tags */}
      {builder.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {builder.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-0.5 text-[10px] text-white/40"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
