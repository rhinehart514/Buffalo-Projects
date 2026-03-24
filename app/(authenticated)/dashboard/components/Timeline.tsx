"use client";

import { useState } from "react";

import type {
  Builder,
  Opportunity,
  Week,
  WeeklyMilestone,
} from "@/types/accelerator";
import { WEEK_PROMPTS } from "@/types/accelerator";

function formatDeadline(raw: string): string {
  try {
    const date = new Date(raw);
    if (isNaN(date.getTime())) {
      return raw;
    }
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return raw;
  }
}

interface TimelineProps {
  builder: Builder;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
}

export function Timeline({
  builder,
  milestones,
  opportunities,
}: TimelineProps) {
  const isSolo = builder.mode === "solo";
  const completedWeeks = new Set(milestones.map((m) => m.week));
  const milestoneMap = new Map(milestones.map((m) => [m.week, m]));
  const deadlines = opportunities.filter((o) => o.deadline);
  const [expandedWeek, setExpandedWeek] = useState<Week | null>(null);

  if (isSolo) {
    return (
      <div className="space-y-6">
        {/* Chronological milestone history */}
        <div className="space-y-1">
          <p className="mb-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            Milestones
          </p>
          {milestones.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              No milestones yet. Submit your first one to get started.
            </p>
          ) : (
            milestones
              .slice()
              .sort((a, b) => a.week - b.week)
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setExpandedWeek(expandedWeek === m.week ? null : m.week)
                  }
                  className="flex w-full items-start gap-3 py-2 text-left cursor-pointer hover:bg-secondary -mx-3 px-3 rounded-lg transition-colors"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-400">
                    ✓
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Milestone {m.week}
                    </p>
                    <p className="text-[10px] text-foreground/30 truncate">
                      {m.shipped}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground mt-0.5">
                    {expandedWeek === m.week ? "▾" : "▸"}
                  </span>
                </button>
              ))
          )}
          {/* Expanded milestone content */}
          {expandedWeek && milestoneMap.get(expandedWeek) && (
            <div className="ml-8 mb-2 rounded-lg border border-border bg-card p-3 space-y-1.5">
              <div>
                <span className="text-[10px] text-muted-foreground uppercase">
                  Shipped:{" "}
                </span>
                <span className="text-xs text-muted-foreground">
                  {milestoneMap.get(expandedWeek)!.shipped}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase">
                  Learned:{" "}
                </span>
                <span className="text-xs text-muted-foreground">
                  {milestoneMap.get(expandedWeek)!.learned}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase">
                  Next:{" "}
                </span>
                <span className="text-xs text-muted-foreground">
                  {milestoneMap.get(expandedWeek)!.next}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Deadlines from opportunities */}
        {deadlines.length > 0 && (
          <div className="space-y-1">
            <p className="mb-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Deadlines
            </p>
            {deadlines.map((opp) => (
              <a
                key={opp.id}
                href={opp.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-lg py-1.5 hover:bg-secondary transition-colors"
              >
                <span className="w-20 shrink-0 text-[10px] font-mono text-muted-foreground">
                  {formatDeadline(opp.deadline!)}
                </span>
                <p className="truncate text-xs text-muted-foreground">
                  {opp.title}
                </p>
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Week schedule */}
      <div className="space-y-1">
        <p className="mb-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Schedule
        </p>
        {([1, 2, 3, 4, 5] as Week[]).map((week) => {
          const done = completedWeeks.has(week);
          const isCurrent = week === (builder.currentWeek ?? 0);
          const prompt = WEEK_PROMPTS[week][builder.track];
          const milestone = milestoneMap.get(week);
          const isExpanded = expandedWeek === week;

          return (
            <div key={week}>
              {(() => {
                const inner = (
                  <>
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        done
                          ? "bg-success/20 text-success"
                          : isCurrent
                            ? "bg-primary/20 text-primary ring-1 ring-ring/30"
                            : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {done ? "\u2713" : week}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-medium ${
                          done
                            ? "text-muted-foreground"
                            : isCurrent
                              ? "text-foreground/70"
                              : "text-muted-foreground"
                        }`}
                      >
                        {prompt.title}
                      </p>
                      {isCurrent && (
                        <p className="mt-0.5 text-[10px] text-primary/50">
                          This week
                        </p>
                      )}
                    </div>
                    {done && (
                      <span className="text-[10px] text-muted-foreground mt-0.5">
                        {isExpanded ? "▾" : "▸"}
                      </span>
                    )}
                  </>
                );
                return done ? (
                  <button
                    type="button"
                    onClick={() => setExpandedWeek(isExpanded ? null : week)}
                    className="flex w-full items-start gap-3 py-2 text-left cursor-pointer hover:bg-secondary -mx-3 px-3 rounded-lg transition-colors"
                  >
                    {inner}
                  </button>
                ) : (
                  <div
                    className={`flex w-full items-start gap-3 py-2 text-left ${
                      isCurrent ? "-mx-3 rounded-lg bg-primary/[0.04] px-3" : ""
                    }`}
                  >
                    {inner}
                  </div>
                );
              })()}
              {/* Expanded milestone content */}
              {isExpanded && milestone && (
                <div className="ml-8 mb-2 rounded-lg border border-border bg-card p-3 space-y-1.5">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase">
                      Shipped:{" "}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {milestone.shipped}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase">
                      Learned:{" "}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {milestone.learned}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase">
                      Next:{" "}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {milestone.next}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Deadlines from opportunities */}
      {deadlines.length > 0 && (
        <div className="space-y-1">
          <p className="mb-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            Deadlines
          </p>
          {deadlines.map((opp) => (
            <a
              key={opp.id}
              href={opp.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg py-1.5 hover:bg-secondary transition-colors"
            >
              <span className="w-20 shrink-0 text-[10px] font-mono text-muted-foreground">
                {formatDeadline(opp.deadline!)}
              </span>
              <p className="truncate text-xs text-muted-foreground">
                {opp.title}
              </p>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
