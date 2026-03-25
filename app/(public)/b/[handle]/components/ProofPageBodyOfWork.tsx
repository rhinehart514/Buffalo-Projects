import type { Project, WeeklyMilestone } from "@/types/accelerator";

interface Props {
  projects: Project[];
  milestones: WeeklyMilestone[];
}

/**
 * Body of Work grid — renders when builder has 3+ projects.
 * Shows project cards in a 2-col desktop / 1-col mobile grid.
 */
export function ProofPageBodyOfWork({ projects, milestones }: Props) {
  if (projects.length < 3) {
    return null;
  }

  return (
    <div className="space-y-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        BODY OF WORK
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {projects.map((project) => {
          // Find first photo from milestones for this project as thumbnail
          const projectPhotos = milestones.flatMap((m) => m.photos ?? []);
          const thumbnail = project.coverImageUrl || projectPhotos[0];

          return (
            <div
              key={project.id}
              className="rounded-lg border border-border bg-card p-4 space-y-2"
            >
              {thumbnail && (
                <div className="aspect-video rounded-md overflow-hidden bg-input">
                  <img
                    src={thumbnail}
                    alt={project.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              <h4 className="text-sm font-semibold text-foreground">
                {project.title}
              </h4>
              {project.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {project.description}
                </p>
              )}
              <div className="flex items-center gap-2">
                {project.projectUrl && (
                  <span className="text-[10px] text-primary/60">Live</span>
                )}
                {project.githubRepoUrl && (
                  <span className="text-[10px] text-primary/60">GitHub</span>
                )}
                {project.metricLabel && (
                  <span className="text-[10px] text-primary/60">
                    {project.metricValue} {project.metricLabel}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
