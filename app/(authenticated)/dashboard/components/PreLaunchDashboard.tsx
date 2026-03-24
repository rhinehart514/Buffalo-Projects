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
    <div className="flex flex-col text-foreground selection:bg-primary/20 md:h-[calc(100vh-62px)] md:overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-8 px-6 py-12 md:px-8 md:py-16">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                Welcome back, {displayName}.
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {COHORT_LABEL} cohort starts April 7.
              </p>
            </div>
            {daysToGo > 0 && (
              <div className="shrink-0 text-right">
                <p className="text-2xl font-bold text-foreground">{daysToGo}</p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  days to go
                </p>
              </div>
            )}
          </div>

          {/* Setup Checklist */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Set up your proof page
            </p>

            <div className="space-y-3">
              {/* Completed items from onboarding */}
              <div className="flex items-center gap-3">
                <span className="text-success text-sm">&#10003;</span>
                <span className="text-sm text-muted-foreground">
                  Choose your track
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-success text-sm">&#10003;</span>
                <span className="text-sm text-muted-foreground">
                  Add your tags
                </span>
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
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <p className="text-xs text-muted-foreground">
                Your proof page:{" "}
                <span className="text-muted-foreground">
                  buffaloprojects.com/b/{builder.handle}
                </span>
              </p>
              <Link
                href={`/b/${builder.handle}`}
                className="text-xs text-primary hover:text-primary transition-colors"
              >
                Preview →
              </Link>
            </div>
          </div>

          {/* Curriculum Preview */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Preview your curriculum
            </p>

            <div className="space-y-3">
              {weeks.map((week) => {
                const entry = WEEK_CURRICULUM[week][track];
                return (
                  <div
                    key={week}
                    className="rounded-lg border border-border bg-card p-4"
                  >
                    <p className="text-xs font-medium text-foreground/70">
                      <span className="text-foreground/30">Week {week}:</span>{" "}
                      {entry.title}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {entry.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pod Section */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Your pod
            </p>
            <p className="text-sm text-muted-foreground">
              Pod assignments go out before kickoff.
            </p>
            <p className="text-sm text-muted-foreground">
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
          <span className="text-success text-sm">&#10003;</span>
        ) : (
          <span className="text-muted-foreground text-sm">&#9675;</span>
        )}
        <span
          className={`text-sm ${done ? "text-muted-foreground" : "text-muted-foreground"}`}
        >
          {label}
        </span>
      </div>
      {!done && (
        <Link
          href={href}
          className="shrink-0 text-xs text-primary hover:text-primary transition-colors"
        >
          Edit in settings →
        </Link>
      )}
    </div>
  );
}
