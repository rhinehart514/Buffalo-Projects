import type { Project, WeeklyMilestone } from "@/types/accelerator";

interface Props {
  project: Project;
  handle: string;
  milestones: WeeklyMilestone[];
}

function statusDot(status?: "live" | "down" | "unknown"): string {
  if (status === "live") {
    return "\uD83D\uDFE2";
  }
  if (status === "down") {
    return "\uD83D\uDD34";
  }
  return "\uD83D\uDFE1";
}

function statusLabel(status?: "live" | "down" | "unknown"): string {
  if (status === "live") {
    return "Live";
  }
  if (status === "down") {
    return "Down";
  }
  return "Unknown";
}

/**
 * Content-agnostic project card.
 * Detects content type and adapts rendering:
 * - Code builder: iframe + GitHub link + tech stack
 * - Photo-based: masonry photo grid
 * - Metric-prominent: big number card
 * - Minimal: title + description only
 */
export function ProofPageProject({ project, milestones }: Props) {
  const hasCode = !!(project.githubRepoUrl || project.projectUrl);
  const hasPhotos = milestones.some((m) => m.photos && m.photos.length > 0);
  const hasMetric = !!(project.metricLabel && project.metricValue);

  // Collect all photos from milestones
  const allPhotos = milestones.flatMap((m) => m.photos ?? []);

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Code builder card: iframe preview */}
      {hasCode && project.projectUrl && (
        <div className="aspect-video bg-input overflow-hidden relative">
          <iframe
            src={project.projectUrl}
            title={`${project.title} preview`}
            className="w-full h-full border-0 pointer-events-none"
            sandbox="allow-scripts allow-same-origin"
            loading="lazy"
            tabIndex={-1}
            aria-hidden="true"
          />
          <div className="absolute inset-0" aria-hidden="true" />
        </div>
      )}

      {/* Photo card: masonry grid (when no code URL) */}
      {!hasCode && hasPhotos && allPhotos.length > 0 && (
        <div className="grid grid-cols-2 gap-0.5">
          {allPhotos.slice(0, 4).map((url, idx) => (
            <div
              key={url}
              className={`aspect-square overflow-hidden ${
                allPhotos.length === 1 ? "col-span-2" : ""
              }`}
            >
              <img
                src={url}
                alt={`${project.title} photo ${idx + 1}`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          ))}
          {allPhotos.length > 4 && (
            <div className="aspect-square bg-input flex items-center justify-center">
              <span className="text-sm text-muted-foreground">
                +{allPhotos.length - 4} more
              </span>
            </div>
          )}
        </div>
      )}

      {/* Cover image fallback */}
      {!hasCode && !hasPhotos && project.coverImageUrl && (
        <div className="aspect-video overflow-hidden">
          <img
            src={project.coverImageUrl}
            alt={project.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>
      )}

      <div className="p-4 space-y-3">
        {/* Title + description */}
        <div>
          <h3 className="text-base font-semibold text-foreground">
            {project.title}
          </h3>
          {project.description && (
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
              {project.description}
            </p>
          )}
        </div>

        {/* Metric — prominent display */}
        {hasMetric && (
          <div className="rounded-lg bg-primary/5 border border-primary/10 p-3">
            <p className="text-2xl font-bold text-foreground">
              {project.metricValue}
            </p>
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              {project.metricLabel}
            </p>
          </div>
        )}

        {/* Status — only for code projects */}
        {hasCode &&
          project.projectUrlStatus &&
          project.projectUrlStatus !== "unknown" && (
            <div className="flex items-center gap-2">
              <span className="text-sm">
                {statusDot(project.projectUrlStatus)}
              </span>
              <span className="text-xs text-muted-foreground">
                {statusLabel(project.projectUrlStatus)}
              </span>
            </div>
          )}

        {/* Action links */}
        <div className="flex items-center gap-4">
          {project.projectUrl && (
            <a
              href={project.projectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary/70 hover:text-primary transition-colors"
            >
              {hasCode ? "Try it ↗" : "View ↗"}
            </a>
          )}
          {project.githubRepoUrl && (
            <a
              href={project.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary/70 hover:text-primary transition-colors"
            >
              GitHub ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
