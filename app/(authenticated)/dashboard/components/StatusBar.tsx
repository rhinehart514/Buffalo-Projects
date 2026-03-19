"use client";

import type { Builder, WeeklyMilestone } from "@/types/accelerator";

interface StatusBarProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
  displayName: string;
}

export function StatusBar({
  builder,
  milestones,
  displayName,
}: StatusBarProps) {
  const trackLabel =
    builder.track === "builder" ? "Startup Builder" : "Operator Builder";
  const progress = (milestones.length / 5) * 100;
  const remaining = 5 - milestones.length;
  const isComplete = builder.status === "completed" || milestones.length >= 5;
  const motivationText =
    milestones.length === 0
      ? "Submit your first milestone to get started"
      : isComplete
        ? "All 5 weeks complete — Demo Day ready"
        : `${milestones.length} shipped, ${remaining} to go`;

  return (
    <div className="shrink-0 border-b border-white/[0.06]">
      {/* Full-width progress bar */}
      <div className="h-1 bg-white/[0.04]">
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
          <span className="text-xs text-white/40">·</span>
          <span className="text-xs text-white/50">{trackLabel}</span>
          <span className="text-xs text-white/40">·</span>
          <span className="text-xs text-white/50">
            {builder.status === "completed"
              ? "Complete"
              : builder.currentWeek
                ? `Week ${builder.currentWeek} of 5`
                : "Solo Builder"}
          </span>
        </div>

        <div className="flex items-center gap-2">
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
