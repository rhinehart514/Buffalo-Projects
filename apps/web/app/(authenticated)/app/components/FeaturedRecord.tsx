"use client";

/**
 * FeaturedRecord — the one monumental focal of the inside.
 *
 * You open `/app` to a STUDIO, not a task list: the strongest piece of work
 * looms here as a single `RecordCard variant="featured"` — editorial Display
 * title, the claim that argues it matters, the artifact filling the frame, the
 * recent work disclosed in place. This replaces the old grid-of-equals (a
 * 30px "Your record" header over a three-up MetricTile band) with ONE thing
 * that fills the frame (UXandIA Part 2/5).
 *
 * It consumes the shared RecordCard keystone — the same object the public
 * record, the project page, and the landing composer inherit — so "what you
 * tend is what you send" is literally the same render. The card's own
 * disclosure reveals the recent work IN PLACE (no page jump); "Open project"
 * deep-links to the full project tend surface, carrying the shared vt-project
 * name so the focal morphs into the project page instead of hard-cutting.
 *
 * Status is neutral fact only (live / public / private / agent-active). No
 * readiness/grade vocabulary. No-filler: a field with nothing real to say
 * renders as nothing.
 */

import { ArrowUpRight } from "lucide-react";
import { Link } from "next-view-transitions";

import {
  projectClaim,
  projectEvidence,
  projectLastShipped,
  projectNext,
  projectNow,
  projectSkills,
  projectStage,
  projectStatuses,
} from "../lib/recordCardProps";
import type { LogEntry } from "../lib/workLog";

import { ProjectStateBlock } from "./ProjectStateBlock";

import { Button, RecordCard } from "@/components/ui-next";
import { vtProject } from "@/lib/continuity";
import type { Builder, Project } from "@/types/domain";

interface FeaturedRecordProps {
  project: Project;
  /** This project's work-log rows, newest-first (used for evidence + cadence). */
  entries: LogEntry[];
  /** True when an agent has written work here — surfaces "Agent active". */
  hasAgentActivity: boolean;
  builder: Pick<Builder, "name" | "avatarUrl">;
}

export function FeaturedRecord({
  project,
  entries,
  hasAgentActivity,
  builder,
}: FeaturedRecordProps) {
  const evidence = projectEvidence(entries);
  const skills = projectSkills(project);
  const claim = projectClaim(project);
  const lastShipped = projectLastShipped(project, entries);
  const status = projectStatuses(project, hasAgentActivity);
  // The "where it's at" spine — surfaced on the focal so the monumental project
  // declares its current state, not just its title and a count.
  const now = projectNow(entries);
  const next = projectNext(project);
  const stage = projectStage(project);

  const card = (
    <RecordCard
      variant="featured"
      mode="tend"
      title={project.title}
      {...(claim ? { claim } : {})}
      {...(project.coverImageUrl
        ? { coverImageUrl: project.coverImageUrl }
        : {})}
      evidence={evidence}
      evidenceCount={entries.length}
      {...(lastShipped ? { lastShipped } : {})}
      {...(skills ? { skills } : {})}
      status={status}
      provenance={{
        owner: builder.name,
        ...(builder.avatarUrl ? { ownerAvatarUrl: builder.avatarUrl } : {}),
        source: "Your record",
      }}
      viewTransitionName={vtProject(project.id)}
      // The "where it's at" spine is surfaced COLLAPSED on the focal (not hidden
      // behind the disclosure) so the monumental project declares its current
      // state at rest. It rides in `claim`-adjacent space via tendBody only when
      // expanded; the visible-at-rest band is rendered below the card.
      actions={
        <Button
          asChild
          variant="secondary"
          size="sm"
          rightIcon={<ArrowUpRight size={14} />}
        >
          <Link href={`/app/${project.id}`}>Open project</Link>
        </Button>
      }
    />
  );

  // Render the state spine as a visible band the focal owns, so "Now / Next /
  // Stage" reads at rest — the studio opens on WHERE THE WORK IS, not just a
  // title. It sits on its own panel directly under the focal card.
  return (
    <div className="flex flex-col gap-3">
      {card}
      <ProjectStateBlock
        {...(stage ? { stage } : {})}
        now={now}
        {...(next ? { next } : {})}
        freshlyAdded={entries.length === 0}
        className="rounded-card border border-border bg-card px-5 py-4"
      />
    </div>
  );
}
