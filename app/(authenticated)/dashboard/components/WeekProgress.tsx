"use client";

import { cn } from "@/lib/utils";
import type { Week, Track, WeeklyMilestone } from "@/types/accelerator";
import { WEEK_PROMPTS } from "@/types/accelerator";

interface WeekProgressProps {
  currentWeek: Week;
  track: Track;
  milestones: WeeklyMilestone[];
  onWeekClick?: (week: Week) => void;
}

export function WeekProgress({
  currentWeek,
  track,
  milestones,
  onWeekClick,
}: WeekProgressProps) {
  const completedWeeks = new Set(milestones.map((m) => m.week));

  return (
    <div className="space-y-3">
      <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
        Week Progress
      </p>
      <div className="flex items-center gap-2">
        {([1, 2, 3, 4, 5] as Week[]).map((week) => {
          const isCompleted = completedWeeks.has(week);
          const isCurrent = week === currentWeek && !isCompleted;
          const isFuture = week > currentWeek && !isCompleted;
          const prompt = WEEK_PROMPTS[week][track];

          return (
            <button
              key={week}
              onClick={() => isCompleted && onWeekClick?.(week)}
              disabled={isFuture}
              className={cn(
                "group relative flex-1 rounded-lg border p-3 text-left transition-all",
                isCompleted &&
                  "border-emerald-500/30 bg-emerald-500/[0.06] cursor-pointer hover:border-emerald-500/50",
                isCurrent &&
                  "border-blue-500/40 bg-blue-500/[0.08] ring-1 ring-blue-500/20",
                isFuture &&
                  "border-white/[0.06] bg-white/[0.01] opacity-40 cursor-not-allowed",
              )}
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold",
                    isCompleted && "bg-emerald-500/20 text-emerald-400",
                    isCurrent && "bg-blue-500/20 text-blue-400",
                    isFuture && "bg-white/5 text-white/20",
                  )}
                >
                  {isCompleted ? "✓" : week}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-medium truncate",
                    isCompleted && "text-emerald-400/70",
                    isCurrent && "text-blue-400/70",
                    isFuture && "text-white/20",
                  )}
                >
                  Wk {week}
                </span>
              </div>
              <p
                className={cn(
                  "text-[10px] leading-tight line-clamp-2",
                  isCompleted && "text-white/40",
                  isCurrent && "text-white/50",
                  isFuture && "text-white/15",
                )}
              >
                {prompt.title}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
