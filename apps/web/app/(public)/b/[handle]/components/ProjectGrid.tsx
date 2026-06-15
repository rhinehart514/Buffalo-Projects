"use client";

import { Link } from "next-view-transitions";

import { ArtifactBadge } from "./ArtifactBadge";
import type { PublicProjectClient } from "./publicTypes";

import { Reveal, RevealItem } from "@/components/motion";
import {
  Badge,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardTitle,
} from "@/components/ui-next";
import { vtProject, vtStyle } from "@/lib/continuity";
import { cn } from "@/lib/utils";
import type { Project, Vouch, WorkEntry } from "@/types/domain";

interface Props {
  projects: PublicProjectClient[];
  handle: string;
  workEntries: WorkEntry[];
  vouches: Vouch[];
  shareToken?: string;
}

function projectHref(handle: string, project: Project, shareToken?: string) {
  const path = `/b/${handle}/${project.slug || project.id}`;
  if (shareToken && project.privacy !== "public") {
    return `${path}?token=${encodeURIComponent(shareToken)}`;
  }
  return path;
}

function getEntryCountForProject(
  project: Project,
  workEntries: WorkEntry[],
): number {
  return workEntries.filter((e) => e.projectId === project.id).length;
}

function getVouchCountForProject(project: Project, vouches: Vouch[]): number {
  return vouches.filter((v) => v.projectId === project.id).length;
}

function firstProofLine(
  project: Project,
  _entryCount: number,
  _vouchCount: number,
): string | null {
  // Only surface a proof line when the builder has authored one — never
  // fabricate a fallback sentence from structural signals.
  if (project.proofStatements?.[0]) {
    return project.proofStatements[0];
  }
  if (project.metricValue && project.metricLabel) {
    return `${project.metricValue} ${project.metricLabel}`;
  }
  return null;
}

interface ProjectCardProps {
  project: PublicProjectClient;
  handle: string;
  entryCount: number;
  vouchCount: number;
  /** Compact = 2-col grid cards. Full = single wide card */
  compact: boolean;
  shareToken?: string;
}

function ProjectCard({
  project,
  handle,
  entryCount,
  vouchCount,
  compact,
  shareToken,
}: ProjectCardProps) {
  const hasLink = !!(project.projectUrl || project.githubRepoUrl);
  const proofLine = firstProofLine(project, entryCount, vouchCount);
  const signals = [
    entryCount > 0
      ? `${entryCount} ${entryCount === 1 ? "entry" : "entries"}`
      : null,
    vouchCount > 0
      ? `${vouchCount} ${vouchCount === 1 ? "vouch" : "vouches"}`
      : null,
    project.metricValue && project.metricLabel
      ? `${project.metricValue} ${project.metricLabel}`
      : null,
    project.stage,
  ].filter((signal): signal is string => Boolean(signal));

  return (
    <CardLink
      asChild
      variant="interactive"
      padding="none"
      radius="xl"
      // Explicit press feedback: color-only darken (no transform/scale per the
      // motion doctrine). Focus-visible ring is already supplied by CardLink
      // (.focus-blue).
      className={cn("bg-background active:bg-muted/40", compact && "h-full")}
      // CONTINUITY: this card grows into the project page's hero during
      // navigation (shared-element view transition). The name comes from the
      // single-sourced helper (continuity.ts rule #2 — never hand-write it) and
      // is unique per page (page.tsx excludes the featured project from the grid).
      style={vtStyle(vtProject(project.id))}
    >
      <Link href={projectHref(handle, project, shareToken)} prefetch={false}>
        {project.coverImageUrl && !compact && (
          <div className="aspect-video overflow-hidden">
            <img
              src={project.coverImageUrl}
              alt={project.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-[1.02]"
              loading="lazy"
            />
          </div>
        )}

        {compact && project.coverImageUrl && (
          <div className="aspect-[16/7] overflow-hidden">
            <img
              src={project.coverImageUrl}
              alt={project.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-[1.02]"
              loading="lazy"
            />
          </div>
        )}

        <CardContent className={cn("p-4", compact ? "gap-3" : "gap-4 sm:p-5")}>
          <CardHeader className="mb-0 flex-row items-start justify-between gap-2">
            <CardTitle className={cn("min-w-0", compact && "text-sm")}>
              {project.title}
            </CardTitle>
            <div className="mt-0.5 flex shrink-0 items-center gap-2">
              {/* Rationed blue: a Live dot ONLY when the URL was genuinely
                  verified up (projectUrlStatus === "live") — never inferred
                  from mere URL presence (that would claim a truth we don't
                  hold). Static, no pulse, per the motion doctrine. */}
              {project.projectUrlStatus === "live" && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-success"
                  />
                  Live
                </span>
              )}
              <ArtifactBadge project={project} />
            </div>
          </CardHeader>

          {project.description && (
            <CardDescription
              className={cn("line-clamp-2 leading-5", compact && "text-xs")}
            >
              {project.description}
            </CardDescription>
          )}

          {project.coBuilders && project.coBuilders.length > 0 && (
            <p
              className={cn(
                "text-foreground-secondary",
                compact ? "text-[10px]" : "text-[11px]",
              )}
            >
              Built with{" "}
              {project.coBuilders
                .map((c) => (c.handle ? `@${c.handle}` : c.name))
                .join(", ")}
            </p>
          )}

          {proofLine && (
            // A band, not a card-in-card (DESIGN.md: cards only for inspectable
            // objects, never nested). Hairline + faint fill lifts it just enough.
            <div className="rounded-lg border border-border bg-muted/15 px-3 py-3">
              <p className="text-[10px] text-foreground-tertiary">
                Work signal
              </p>
              <p className="mt-1 text-[12px] leading-5 text-foreground">
                {proofLine}
              </p>
            </div>
          )}

          {!project.githubRepoUrl && project.projectUrl && (
            <p className="truncate font-mono text-[10px] text-foreground-tertiary">
              {project.projectUrl
                .replace(/^https?:\/\//, "")
                .replace(/\/$/, "")}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {signals.map((signal) => (
              <Badge
                key={signal}
                variant="secondary"
                appearance="light"
                size="sm"
                className="bg-background text-[10px]"
              >
                {signal}
              </Badge>
            ))}
          </div>

          <CardFooter className="mt-0 justify-between gap-3 border-t border-border pt-3">
            <span className="text-[11px] font-medium text-foreground">
              Open the work
            </span>
            {!compact && hasLink && (
              <div className="flex items-center gap-3">
                {project.projectUrl && (
                  <span className="text-xs text-foreground-secondary">
                    Live work
                  </span>
                )}
                {project.githubRepoUrl && (
                  <span className="text-xs text-foreground-secondary">
                    Repository
                  </span>
                )}
              </div>
            )}
          </CardFooter>
        </CardContent>
      </Link>
    </CardLink>
  );
}

/**
 * Unified project grid — replaces both ProofPageProject and ProofPageBodyOfWork.
 * - 1–2 projects: single-column full cards
 * - 3+ projects: 2-column compact cards
 */
export function ProjectGrid({
  projects,
  handle,
  workEntries,
  vouches,
  shareToken,
}: Props) {
  if (projects.length === 0) {
    return null;
  }

  const compact = projects.length >= 3;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="eyebrow">Projects</p>
        <Badge variant="secondary" appearance="light" size="lg">
          {projects.length} project{projects.length === 1 ? "" : "s"}
        </Badge>
      </div>
      <Reveal
        whileInView
        className={
          compact
            ? "grid grid-cols-1 md:grid-cols-2 gap-3"
            : "flex flex-col gap-4"
        }
      >
        {projects.map((project) => (
          <RevealItem key={project.id}>
            <ProjectCard
              project={project}
              handle={handle}
              entryCount={getEntryCountForProject(project, workEntries)}
              vouchCount={getVouchCountForProject(project, vouches)}
              compact={compact}
              shareToken={shareToken}
            />
          </RevealItem>
        ))}
      </Reveal>
    </div>
  );
}
