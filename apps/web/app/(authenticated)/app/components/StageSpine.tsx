"use client";

/**
 * StageSpine — the seven-stage pipeline read as one quiet ink spine.
 *
 * The state vocabulary the surface is named for ("where the work is at") needs
 * a visible position marker. This renders the seven `ProjectStage` values as a
 * row of dots: past stages recede, the current stage is a wider filled bar, and
 * future stages stay muted. Blue is NOT spent here — the spine is neutral ink so
 * the rationed blue can carry `live` and the forward `Next` edge instead.
 *
 * Accessibility: the dots are aria-hidden decoration; the spine carries a single
 * accessible name ("Stage: launching, 6 of 7") so a screen reader gets the
 * position without reading seven empty list items. The label echoes the stage
 * in words for sighted users.
 *
 * Lives in /app (not ui-next) because ui-next is owned elsewhere; it is a thin
 * presentational primitive bound to the shared `ProjectStage` enum, so a future
 * lift into ui-next is mechanical.
 */

import { cn } from "@/lib/utils";
import type { ProjectStage } from "@/types/domain";

const STAGES: readonly ProjectStage[] = [
  "idea",
  "research",
  "planning",
  "building",
  "testing",
  "launching",
  "scaling",
] as const;

const STAGE_LABEL: Record<ProjectStage, string> = {
  idea: "Idea",
  research: "Research",
  planning: "Planning",
  building: "Building",
  testing: "Testing",
  launching: "Launching",
  scaling: "Scaling",
};

export function StageSpine({
  stage,
  className,
}: {
  stage: ProjectStage;
  className?: string;
}) {
  const idx = STAGES.indexOf(stage);
  const position = idx + 1;
  const label = STAGE_LABEL[stage];

  return (
    <span
      className={cn("inline-flex items-center gap-2.5", className)}
      role="img"
      aria-label={`Stage: ${label}, ${position} of ${STAGES.length}`}
    >
      <span className="flex items-center gap-1.5" aria-hidden>
        {STAGES.map((s, i) => (
          <span
            key={s}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              i === idx
                ? "w-6 bg-foreground"
                : i < idx
                  ? "w-3 bg-foreground/45"
                  : "w-3 bg-muted",
            )}
          />
        ))}
      </span>
      <span
        aria-hidden
        className="text-[12px] font-medium text-foreground-secondary"
      >
        {label}
      </span>
    </span>
  );
}
