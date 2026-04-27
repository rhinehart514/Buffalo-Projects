import Link from "next/link";

import { ArtifactBadge } from "./ArtifactBadge";

import type { Project, Vouch, WorkEntry } from "@/types/accelerator";

interface Props {
  projects: Project[];
  handle: string;
  workEntries: WorkEntry[];
  vouches: Vouch[];
}

function getEntryCountForProject(
  project: Project,
  workEntries: WorkEntry[],
): number {
  return workEntries.filter((e) => e.projectId === project.id).length;
}

function getVouchCountForProject(_project: Project, _vouches: Vouch[]): number {
  // Vouches are per-builder right now, not per-project.
  // Return 0 until project-level vouches are implemented.
  return 0;
}

interface ProjectCardProps {
  project: Project;
  handle: string;
  entryCount: number;
  vouchCount: number;
  /** Compact = 2-col grid cards. Full = single wide card */
  compact: boolean;
}

function ProjectCard({
  project,
  handle,
  entryCount,
  vouchCount,
  compact,
}: ProjectCardProps) {
  const hasLink = !!(project.projectUrl || project.githubRepoUrl);

  const inner = (
    <div
      className={`group rounded-[20px] border border-white/[0.063] bg-white/[0.024] backdrop-blur-[56px] overflow-hidden transition-colors hover:border-white/[0.1] ${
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

      <div className={`p-4 space-y-3 ${compact ? "space-y-2" : ""}`}>
        {/* Header row: title + artifact badge */}
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`font-semibold text-[#EAEDF3] leading-tight ${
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
            className={`text-[#8B8FA5] line-clamp-2 ${
              compact ? "text-xs" : "text-sm"
            }`}
          >
            {project.description}
          </p>
        )}

        {/* URL display for URL-based projects */}
        {!project.githubRepoUrl && project.projectUrl && (
          <p className="text-[10px] font-mono text-[#5C6078] truncate">
            {project.projectUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </p>
        )}

        {/* Stats row */}
        <div className="flex items-center gap-3 pt-0.5">
          {entryCount > 0 && (
            <span className="text-[10px] font-mono text-[#5C6078]">
              {entryCount} {entryCount === 1 ? "entry" : "entries"}
            </span>
          )}
          {vouchCount > 0 && (
            <span className="text-[10px] font-mono text-[#5C6078]">
              {vouchCount} {vouchCount === 1 ? "vouch" : "vouches"}
            </span>
          )}
          {/* Metric value */}
          {project.metricValue && project.metricLabel && (
            <span className="text-[10px] font-mono text-[#5C6078]">
              {project.metricValue} {project.metricLabel}
            </span>
          )}
        </div>

        {/* External link (not shown when the whole card is already linked) */}
        {!compact && hasLink && (
          <div className="flex items-center gap-3 pt-1">
            {project.projectUrl && (
              <a
                href={project.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-xs text-[#3B82F6]/70 hover:text-[#3B82F6] transition-colors"
              >
                View ↗
              </a>
            )}
            {project.githubRepoUrl && (
              <a
                href={project.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-xs text-[#3B82F6]/70 hover:text-[#3B82F6] transition-colors"
              >
                GitHub ↗
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // Link to future project detail page
  return (
    <Link
      href={`/b/${handle}/${project.id}`}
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
export function ProjectGrid({ projects, handle, workEntries, vouches }: Props) {
  if (projects.length === 0) {
    return null;
  }

  const compact = projects.length >= 3;

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-[#5C6078]">
        {projects.length === 1 ? "PROJECT" : "PROJECTS"}
      </p>
      <div
        className={
          compact
            ? "grid grid-cols-1 md:grid-cols-2 gap-3"
            : "flex flex-col gap-4"
        }
      >
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            handle={handle}
            entryCount={getEntryCountForProject(project, workEntries)}
            vouchCount={getVouchCountForProject(project, vouches)}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}
