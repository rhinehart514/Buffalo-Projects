"use client";

import Link from "next/link";
import { useState } from "react";

import { MilestoneForm } from "./MilestoneForm";

import { cn } from "@/lib/utils";
import type { Builder, Week, WeeklyMilestone } from "@/types/accelerator";
import { WEEK_CURRICULUM } from "@/types/accelerator";

interface ThisWeekProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
  onSubmitMilestone: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void>;
}

export function ThisWeek({
  builder,
  milestones,
  onSubmitMilestone,
}: ThisWeekProps) {
  const [showForm, setShowForm] = useState(false);
  const currentWeek = builder.currentWeek ?? 1;
  const curriculum = WEEK_CURRICULUM[currentWeek][builder.track];
  const currentMilestone = milestones.find(
    (m) => m.week === currentWeek,
  );
  const completedWeeks = new Set(milestones.map((m) => m.week));
  const isCompleted = builder.status === "completed" || milestones.length >= 5;

  // Completed builder — celebration state
  if (isCompleted && currentMilestone) {
    return (
      <div className="space-y-5">
        {/* Week arc — all done */}
        <div className="flex items-stretch gap-1">
          {([1, 2, 3, 4, 5] as Week[]).map((week) => (
            <div
              key={week}
              className="flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 border border-emerald-500/20 bg-emerald-500/[0.04]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-[10px] font-bold text-emerald-400">
                ✓
              </span>
              <span className="text-[9px] leading-tight text-center text-emerald-400/50">
                {
                  ["Orient", "Build", "Distribute", "Iterate", "Demo Day"][
                    week - 1
                  ]
                }
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-6 space-y-4 text-center">
          <p className="text-lg font-semibold text-emerald-400">
            Program complete
          </p>
          <p className="text-sm text-white/50">
            You shipped 5 milestones. Your proof page is live — share it with
            employers, mentors, and anyone who should see what you built.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href={`/b/${builder.handle}`}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
            >
              View your proof page →
            </Link>
            {builder.workspaceCode && (
              <Link
                href={`/edit/${builder.workspaceCode}`}
                className="text-sm text-white/40 hover:text-blue-400 transition-colors"
              >
                Edit project
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Week arc — the 5-week journey */}
      <div className="flex items-stretch gap-1">
        {([1, 2, 3, 4, 5] as Week[]).map((week) => {
          const done = completedWeeks.has(week);
          const isCurrent = week === currentWeek;
          const weekNames = [
            "Orient",
            "Build",
            "Distribute",
            "Iterate",
            "Demo Day",
          ];
          return (
            <div
              key={week}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 transition-all",
                isCurrent
                  ? "border border-blue-500/30 bg-blue-500/[0.08]"
                  : done
                    ? "border border-emerald-500/20 bg-emerald-500/[0.04]"
                    : "border border-white/[0.04] bg-white/[0.01]",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold",
                  isCurrent
                    ? "bg-blue-500/20 text-blue-400"
                    : done
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-white/[0.04] text-white/50",
                )}
              >
                {done ? "✓" : week}
              </span>
              <span
                className={cn(
                  "text-[9px] leading-tight text-center",
                  isCurrent
                    ? "text-blue-400/70"
                    : done
                      ? "text-emerald-400/50"
                      : "text-white/40",
                )}
              >
                {weekNames[week - 1]}
              </span>
            </div>
          );
        })}
      </div>

      {/* Curriculum content */}
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-5">
        {/* Title + description */}
        <div>
          <p className="text-xs font-mono text-blue-400/70 uppercase tracking-wider mb-1">
            Week {currentWeek}
          </p>
          <h2 className="text-xl font-semibold text-white">
            {curriculum.title}
          </h2>
          <p className="mt-1.5 text-sm text-white/40">
            {curriculum.description}
          </p>
        </div>

        {/* Topics */}
        <div className="space-y-2">
          {curriculum.topics.map((topic) => (
            <div key={topic} className="flex items-start gap-2.5">
              <span className="mt-1.5 block h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500/30" />
              <span className="text-sm text-white/50">{topic}</span>
            </div>
          ))}
        </div>

        {/* Fresh / Building guidance */}
        {(curriculum.fresh || curriculum.building) && (
          <div className="grid gap-3 md:grid-cols-2">
            {curriculum.fresh && (
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3">
                <p className="text-[10px] text-white/50 uppercase tracking-wider mb-1">
                  Starting fresh?
                </p>
                <p className="text-xs text-white/55 leading-relaxed">
                  {curriculum.fresh}
                </p>
              </div>
            )}
            {curriculum.building && (
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3">
                <p className="text-[10px] text-white/50 uppercase tracking-wider mb-1">
                  Already building?
                </p>
                <p className="text-xs text-white/55 leading-relaxed">
                  {curriculum.building}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Deliverable */}
        <p className="text-sm text-white/50">
          <span className="text-blue-400/70">Deliverable:</span>{" "}
          {curriculum.deliverable}
        </p>

        {/* Primary CTA or Submitted state */}
        {currentMilestone ? (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] text-emerald-400 font-bold">
                ✓
              </span>
              <p className="text-sm font-medium text-emerald-400/80">
                Week {currentWeek} submitted
              </p>
            </div>
            <div className="space-y-2 text-sm">
              <div>
                <p className="text-[10px] text-white/50 uppercase tracking-wider">
                  Shipped
                </p>
                <p className="text-white/60">{currentMilestone.shipped}</p>
              </div>
              <div>
                <p className="text-[10px] text-white/50 uppercase tracking-wider">
                  Learned
                </p>
                <p className="text-white/60">{currentMilestone.learned}</p>
              </div>
              <div>
                <p className="text-[10px] text-white/50 uppercase tracking-wider">
                  Next
                </p>
                <p className="text-white/60">{currentMilestone.next}</p>
              </div>
            </div>
            {currentMilestone.evidenceLinks &&
              currentMilestone.evidenceLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {currentMilestone.evidenceLinks.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-xs text-blue-400/70 hover:text-blue-400 transition-colors"
                    >
                      {(() => {
                        try {
                          return new URL(url).hostname;
                        } catch {
                          return url;
                        }
                      })()}{" "}
                      ↗
                    </a>
                  ))}
                </div>
              )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Primary CTA */}
            <div className="flex items-center gap-3">
              {builder.workspaceCode ? (
                <Link
                  href={`/edit/${builder.workspaceCode}`}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
                >
                  Open your project
                  <span className="text-white/60">→</span>
                </Link>
              ) : (
                <button
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
                >
                  Submit your milestone
                </button>
              )}
              <button
                onClick={() => setShowForm(!showForm)}
                className="text-xs text-white/50 hover:text-blue-400 transition-colors"
              >
                {showForm ? "Hide form" : "Submit milestone"}
              </button>
            </div>

            {/* Collapsible milestone form */}
            {showForm && (
              <MilestoneForm
                week={currentWeek}
                track={builder.track}
                onSubmit={onSubmitMilestone}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
