"use client";

/**
 * ProjectStateBlock — the "where the work is at" spine, surfaced collapsed.
 *
 * The inside is named for the STATE of the work, not a past-tense catalog. This
 * block carries that forward-looking state onto the collapsed card: the current
 * stage spine, a "Now" beat (the latest shipped work + its actor/source
 * provenance), and a rationed-blue "Next" forward edge from the builder-authored
 * `currentAsk`. Each piece is real or absent — no-filler, no fabricated stage.
 *
 * Blue is rationed: it is spent ONLY on the "Next" edge label (the one forward
 * signal). The stage spine and the Now provenance stay neutral ink.
 */

import { Bot } from "lucide-react";

import type { ProjectNow } from "../lib/recordCardProps";

import { StageSpine } from "./StageSpine";

import { cn } from "@/lib/utils";
import type { ProjectStage } from "@/types/domain";

interface ProjectStateBlockProps {
  stage?: ProjectStage;
  now: ProjectNow | null;
  next?: string;
  /** When true and there's no `now`, render the "just added" invitation. */
  freshlyAdded?: boolean;
  className?: string;
}

/** The actor · SOURCE provenance chip ("you · GITHUB", "your agent · MCP"). */
function ActorChip({ now }: { now: ProjectNow }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground-secondary">
      {now.byAgent ? (
        <Bot size={13} strokeWidth={1.7} className="text-primary" aria-hidden />
      ) : null}
      <span>{now.by}</span>
      <span aria-hidden className="text-foreground-tertiary">
        ·
      </span>
      <span className="font-mono text-[11px] uppercase tracking-wide text-foreground-tertiary">
        {now.source}
      </span>
    </span>
  );
}

export function ProjectStateBlock({
  stage,
  now,
  next,
  freshlyAdded = false,
  className,
}: ProjectStateBlockProps) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {stage ? <StageSpine stage={stage} /> : null}

      {now ? (
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow-strong">Now</p>
          <p className="text-[14px] leading-relaxed text-foreground [text-wrap:pretty]">
            {now.title}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-foreground-secondary">
              {now.when}
            </span>
            <span aria-hidden className="text-foreground-tertiary">
              ·
            </span>
            <ActorChip now={now} />
          </div>
        </div>
      ) : freshlyAdded ? (
        // A brand-new project with no entries degrades to an honest invitation,
        // never a blank Now block.
        <div className="flex flex-col gap-1">
          <p className="eyebrow-strong">Now</p>
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Just added — log the first update to start its record.
          </p>
        </div>
      ) : null}

      {next ? (
        <p className="flex items-baseline gap-2 text-[13px] leading-relaxed">
          <span className="font-medium text-primary">Next</span>
          <span className="text-foreground [text-wrap:pretty]">{next}</span>
        </p>
      ) : null}
    </div>
  );
}
