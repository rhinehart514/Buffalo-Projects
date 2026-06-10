import type { PublicProjectClient } from "./publicTypes";

import { FeaturedProjectProof } from "@/components/ui-next";

interface FeaturedProofPacketProps {
  handle: string;
  project: PublicProjectClient | undefined;
  token?: string;
}

export function FeaturedProofPacket({
  handle,
  project,
  token,
}: FeaturedProofPacketProps) {
  if (!project) {
    return null;
  }

  const forwardedToken =
    token && project.privacy !== "public" ? token : undefined;
  const href = `/b/${handle}/${project.slug || project.id}${
    forwardedToken ? `?token=${encodeURIComponent(forwardedToken)}` : ""
  }`;
  // No filler: every line on the public card must come from the builder's
  // own record. Sections with nothing real to say are omitted.
  const proofClaims =
    project.proofStatements && project.proofStatements.length > 0
      ? project.proofStatements.slice(0, 2)
      : project.description
        ? [project.description]
        : [];
  const evidence = [
    project.projectUrl ? "Live work" : null,
    project.githubRepoUrl ? "Repository" : null,
    project.metricLabel && project.metricValue
      ? `${project.metricValue} ${project.metricLabel}`
      : null,
    ...(project.primarySkills ?? []).slice(0, 2),
  ].filter((item): item is string => Boolean(item));
  const hasCoBuilders = Boolean(
    project.coBuilders && project.coBuilders.length > 0,
  );
  const hasArtifactContent =
    evidence.length > 0 ||
    hasCoBuilders ||
    proofClaims.length > 1 ||
    Boolean(project.currentAsk);

  return (
    <FeaturedProjectProof
      title={project.title}
      claim={proofClaims[0]}
      href={href}
      actionLabel="Open work"
      artifactLabel="Backed by"
      strongestArtifact={
        hasArtifactContent ? (
          <div className="flex flex-col gap-3">
            {hasCoBuilders ? (
              <p className="text-xs text-foreground-secondary">
                Built with{" "}
                {project
                  .coBuilders!.map((c) => (c.handle ? `@${c.handle}` : c.name))
                  .join(", ")}
              </p>
            ) : null}
            {evidence.length > 0 ? <p>{evidence.join(" · ")}</p> : null}
            {proofClaims.length > 1 ? (
              <div className="flex flex-col gap-2 border-t border-border pt-3">
                {proofClaims.slice(1).map((claim) => (
                  <p key={claim} className="text-foreground-secondary">
                    {claim}
                  </p>
                ))}
              </div>
            ) : null}
            {project.currentAsk ? (
              <p className="text-xs text-foreground-secondary">
                Current ask: {project.currentAsk}
              </p>
            ) : null}
          </div>
        ) : undefined
      }
      className="rounded-shell"
    />
  );
}
