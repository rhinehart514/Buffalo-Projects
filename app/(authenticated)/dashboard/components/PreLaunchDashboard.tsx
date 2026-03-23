"use client";

import Link from "next/link";

import type { Builder, Week } from "@/types/accelerator";
import { WEEK_CURRICULUM } from "@/types/accelerator";

interface PreLaunchDashboardProps {
  builder: Builder;
  displayName: string;
}

const COHORT_START_DATE = new Date("2026-04-07T00:00:00");
const COHORT_LABEL = "Spring 2026";

function daysUntil(target: Date): number {
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function PreLaunchDashboard({
  builder,
  displayName,
}: PreLaunchDashboardProps) {
  const daysToGo = daysUntil(COHORT_START_DATE);
  const track = builder.track;

  const hasOneLiner = !!builder.oneLiner?.trim();
  const hasProjectUrl = !!builder.projectUrl?.trim();
  const hasAvatar = !!builder.avatarUrl?.trim();

  const weeks: Week[] = [1, 2, 3, 4, 5];

  return (
    <div className="flex flex-col text-white selection:bg-blue-400/20 md:h-[calc(100vh-62px)] md:overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-8 px-6 py-12 md:px-8 md:py-16">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                Welcome back, {displayName}.
              </h1>
              <p className="mt-1 text-sm text-white/50">
                {COHORT_LABEL} cohort starts April 7.
              </p>
            </div>
            {daysToGo > 0 && (
              <div className="shrink-0 text-right">
                <p className="text-2xl font-bold text-white">{daysToGo}</p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                  days to go
                </p>
              </div>
            )}
          </div>

          {/* Setup Checklist */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
              Set up your proof page
            </p>

            <div className="space-y-3">
              {/* Completed items from onboarding */}
              <div className="flex items-center gap-3">
                <span className="text-emerald-400 text-sm">&#10003;</span>
                <span className="text-sm text-white/60">
                  Choose your track
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-emerald-400 text-sm">&#10003;</span>
                <span className="text-sm text-white/60">Add your tags</span>
              </div>

              {/* Dynamic items */}
              <ChecklistItem
                done={hasOneLiner}
                label="Write your one-liner — What are you building?"
                href="/dashboard/settings"
              />
              <ChecklistItem
                done={hasProjectUrl}
                label="Add a project URL"
                href="/dashboard/settings"
              />
              <ChecklistItem
                done={hasAvatar}
                label="Upload a profile photo"
                href="/dashboard/settings"
              />
            </div>

            {/* Proof page link */}
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
              <p className="text-xs text-white/40">
                Your proof page:{" "}
                <span className="text-white/60">
                  buffaloprojects.com/b/{builder.handle}
                </span>
              </p>
              <Link
                href={`/b/${builder.handle}`}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
              >
                Preview →
              </Link>
            </div>
          </div>

          {/* Curriculum Preview */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
              Preview your curriculum
            </p>

            <div className="space-y-3">
              {weeks.map((week) => {
                const entry = WEEK_CURRICULUM[week][track];
                return (
                  <div
                    key={week}
                    className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4"
                  >
                    <p className="text-xs font-medium text-white/70">
                      <span className="text-white/30">Week {week}:</span>{" "}
                      {entry.title}
                    </p>
                    <p className="mt-1 text-xs text-white/40">
                      {entry.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pod Section */}
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-white/40">
              Your pod
            </p>
            <p className="text-sm text-white/50">
              Pod assignments go out before kickoff.
            </p>
            <p className="text-sm text-white/50">
              You&apos;ll be matched with 4-6 builders working on similar
              things.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChecklistItem({
  done,
  label,
  href,
}: {
  done: boolean;
  label: string;
  href: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {done ? (
          <span className="text-emerald-400 text-sm">&#10003;</span>
        ) : (
          <span className="text-white/40 text-sm">&#9675;</span>
        )}
        <span
          className={`text-sm ${done ? "text-white/60" : "text-white/40"}`}
        >
          {label}
        </span>
      </div>
      {!done && (
        <Link
          href={href}
          className="shrink-0 text-xs text-blue-400 hover:text-blue-300 transition-colors"
        >
          Edit in settings →
        </Link>
      )}
    </div>
  );
}
