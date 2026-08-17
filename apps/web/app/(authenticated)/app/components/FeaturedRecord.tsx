"use client";

/**
 * FeaturedRecord — the one monumental focal of the inside, as a CANVAS object.
 *
 * You open `/app` to a STUDIO, not a task list — and not a dashboard card. The
 * strongest piece of work is rendered DIRECTLY in the field: the artifact in the
 * light, the title at editorial Display scale, the claim that argues it matters,
 * neutral status as shape-glyphs, and the "where it's at" spine as a quiet
 * left-ruled region. No bordered RecordCard/Bento box — depth comes from the
 * field + light + scale, not card chrome (the canvas rebuild, 2026-06-16).
 *
 * Continuity: the focal carries the shared `vtProject` name, so "Open project"
 * morphs the lit work into the full project tend surface instead of hard-cutting.
 * Status is neutral fact only (live / public / private / link-only / agent-active)
 * — never a readiness grade. No-filler: nothing real to say renders as nothing.
 */

import { ArrowUpRight } from "lucide-react";
import { Link } from "next-view-transitions";

import {
  projectClaim,
  projectLastShipped,
  projectNext,
  projectNow,
  projectSkills,
  projectStage,
  projectStatuses,
} from "../lib/recordCardProps";
import type { LogEntry } from "../lib/workLog";

import { ProjectStateBlock } from "./ProjectStateBlock";

import { Button } from "@/components/ui/Button";
import { Display } from "@/components/ui/Display";
import { type RecordCardStatus } from "@/components/ui/RecordCard";
import { StatusGlyph } from "@/components/ui/StatusBadge";
import { type TelemetryTone } from "@/components/ui/StatusBadge";
import { vtProject, vtStyle } from "@/lib/continuity";
import type { Builder, Project } from "@/types/domain";

interface FeaturedRecordProps {
  project: Project;
  entries: LogEntry[];
  hasAgentActivity: boolean;
  builder: Pick<Builder, "name" | "avatarUrl">;
}

// Neutral status fact → shape-glyph + label (shape encodes state; never a grade).
const STATUS_TONE: Record<RecordCardStatus, TelemetryTone> = {
  live: "live",
  "agent-active": "live",
  public: "done",
  "link-only": "queued",
  private: "idle",
};
const STATUS_LABEL: Record<RecordCardStatus, string> = {
  live: "Live",
  "agent-active": "Agent active",
  public: "Public",
  "link-only": "Link-only",
  private: "Private",
};

export function FeaturedRecord({
  project,
  entries,
  hasAgentActivity,
  builder,
}: FeaturedRecordProps) {
  const claim = projectClaim(project);
  const lastShipped = projectLastShipped(project, entries);
  const status = projectStatuses(project, hasAgentActivity);
  const skills = projectSkills(project);
  const now = projectNow(entries);
  const next = projectNext(project);
  const stage = projectStage(project);

  return (
    <div className="flex flex-col gap-7" style={vtStyle(vtProject(project.id))}>
      {/* The artifact, in the light — full-bleed media, no card frame. */}
      {project.coverImageUrl ? (
        <div className="relative aspect-[16/7] w-full overflow-hidden rounded-card">
          <img
            src={project.coverImageUrl}
            alt=""
            className="size-full object-cover"
            loading="lazy"
          />
        </div>
      ) : null}

      {/* The work, lit — editorial title at scale, claim, neutral status. */}
      <div className="flex flex-col gap-4">
        <p className="eyebrow">Featured work</p>
        <Display as="h2" size="lg" className="max-w-[20ch] text-balance">
          {project.title}
        </Display>
        {claim ? (
          <p className="max-w-[58ch] text-[16px] leading-7 text-foreground-secondary text-pretty">
            {claim}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-foreground-secondary">
          {status.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <StatusGlyph status={STATUS_TONE[s]} size="sm" />
              {STATUS_LABEL[s]}
            </span>
          ))}
          {lastShipped ? (
            <span className="text-foreground-tertiary">{lastShipped}</span>
          ) : null}
        </div>

        {skills ? (
          <p className="text-[13px] text-foreground-tertiary">
            {skills.join(" · ")}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[13px] text-foreground-tertiary">
            {builder.name} · Your record
          </span>
          <Button
            asChild
            variant="secondary"
            size="sm"
            rightIcon={<ArrowUpRight size={14} />}
          >
            <Link href={`/app/${project.id}`}>Open project</Link>
          </Button>
        </div>
      </div>

      {/* "Where it's at" — a quiet left-ruled region of the canvas, not a card. */}
      <ProjectStateBlock
        {...(stage ? { stage } : {})}
        now={now}
        {...(next ? { next } : {})}
        freshlyAdded={entries.length === 0}
        className="border-l-2 border-border/50 pl-5"
      />
    </div>
  );
}
