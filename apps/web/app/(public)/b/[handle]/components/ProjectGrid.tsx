"use client";

import Link from "next/link";

import { ArtifactBadge } from "./ArtifactBadge";

import { Badge, Card } from "@/components/ui-next";
import type { Project, Vouch, WorkEntry } from "@/types/accelerator";

interface Props {
  projects: Project[];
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
  entryCount: number,
  vouchCount: number,
): string | null {
  if (project.proofStatements?.[0]) {
    return project.proofStatements[0];
  }
  if (project.metricValue && project.metricLabel) {
    return `Outcome attached: ${project.metricValue} ${project.metricLabel}.`;
  }
  if (entryCount > 0) {
    return "Dated work entries show how this moved from idea to shipped work.";
  }
  if (vouchCount > 0) {
    return "External validation is tied directly to this project.";
  }
  if (project.githubRepoUrl) {
    return "Source code is linked for reviewers to inspect.";
  }
  if (project.projectUrl) {
    return "A live artifact is available to open and evaluate.";
  }
  return null;
}

interface ProjectCardProps {
  project: Project;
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

  const inner = (
    <div
      className={`group overflow-hidden rounded-shell border border-border bg-background transition-colors hover:border-border-hover hover:bg-card ${
        compact ? "h-full" : ""
      }`}
    >
      {/* Cover image — only when available and no code preview needed */}
      {project.coverImageUrl && !compact && (
        <div className="aspect-video overflow-hidden">
          <img
            src={project.coverImageUrl}
            alt={project.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
        </div>
      )}

      {compact && project.coverImageUrl && (
        <div className="aspect-[16/7] overflow-hidden">
          <img
            src={project.coverImageUrl}
            alt={project.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
        </div>
      )}

      <div
        className={`flex flex-col p-4 ${compact ? "gap-3" : "gap-4 sm:p-5"}`}
      >
        {/* Header row: title + artifact badge */}
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`font-semibold leading-tight text-foreground ${
              compact ? "text-sm" : "text-base"
            }`}
          >
            {project.title}
          </h3>
          <div className="shrink-0 mt-0.5">
            <ArtifactBadge project={project} />
          </div>
        </div>

        {/* Description */}
        {project.description && (
          <p
            className={`line-clamp-2 leading-5 text-foreground-secondary ${
              compact ? "text-xs" : "text-sm"
            }`}
          >
            {project.description}
          </p>
        )}

        {proofLine && (
          <Card variant="panel" radius="md" padding="xs" className="px-3 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
              Proves
            </p>
            <p className="mt-1 text-[12px] leading-5 text-foreground">
              {proofLine}
            </p>
          </Card>
        )}

        {/* URL display for URL-based projects */}
        {!project.githubRepoUrl && project.projectUrl && (
          <p className="truncate font-mono text-[10px] text-foreground-tertiary">
            {project.projectUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </p>
        )}

        {/* Stats row */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {signals.map((signal) => (
            <span
              key={signal}
              className="rounded-badge border border-border bg-background px-2.5 py-1 text-[10px] font-medium text-foreground-secondary"
            >
              {signal}
            </span>
          ))}
        </div>

        {/* External evidence labels stay inside the project card link. */}
        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
          <span className="text-[11px] font-medium text-foreground">
            Inspect project
          </span>
          {!compact && hasLink && (
            <div className="flex items-center gap-3">
              {project.projectUrl && (
                <span className="text-xs text-foreground-secondary transition-colors hover:text-foreground">
                  View ↗
                </span>
              )}
              {project.githubRepoUrl && (
                <span className="text-xs text-foreground-secondary transition-colors hover:text-foreground">
                  GitHub ↗
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Link to future project detail page
  return (
    <Link
      href={projectHref(handle, project, shareToken)}
      className="block no-underline"
      prefetch={false}
    >
      {inner}
    </Link>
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
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
            Projects
          </p>
          <h2 className="mt-2 text-[22px] font-semibold text-foreground">
            Projects people can inspect.
          </h2>
          <p className="mt-2 max-w-[620px] text-[13px] leading-5 text-foreground-secondary">
            Each project card shows what was built, what makes it believable,
            and what a reviewer should inspect first.
          </p>
        </div>
        <Badge variant="secondary" appearance="light" size="lg">
          {projects.length} project{projects.length === 1 ? "" : "s"}
        </Badge>
      </div>
      <div
        className={
          compact
            ? "grid grid-cols-1 md:grid-cols-2 gap-3"
            : "flex flex-col gap-4"
        }
      >
        {projects.map((project) => (
          <div key={project.id}>
            <ProjectCard
              project={project}
              handle={handle}
              entryCount={getEntryCountForProject(project, workEntries)}
              vouchCount={getVouchCountForProject(project, vouches)}
              compact={compact}
              shareToken={shareToken}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
