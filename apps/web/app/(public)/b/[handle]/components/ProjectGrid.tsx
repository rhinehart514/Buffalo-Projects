"use client";

import { Link } from "next-view-transitions";

import { ArtifactBadge } from "./ArtifactBadge";
import type { PublicProjectClient } from "./publicTypes";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";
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
    return "Live work is available to open and evaluate.";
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
      className={cn("bg-background", compact && "h-full")}
      // Shared element: this card grows into the project page's hero
      // surface during navigation (view transition). The name must match
      // the hero's exactly and be unique per page — project id gives both.
      style={{ viewTransitionName: `vt-project-${project.id}` }}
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
            <div className="mt-0.5 shrink-0">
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
            <Card
              variant="panel"
              radius="md"
              padding="xs"
              className="px-3 py-3"
            >
              <CardMeta className="text-[10px] text-foreground-tertiary">
                Work signal
              </CardMeta>
              <CardDescription className="mt-1 text-[12px] leading-5 text-foreground">
                {proofLine}
              </CardDescription>
            </Card>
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
        <div>
          <p className="eyebrow">Projects</p>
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
