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
  const proofClaims =
    project.proofStatements && project.proofStatements.length > 0
      ? project.proofStatements.slice(0, 2)
      : [
          project.description ||
            "This project turns shipped work into an inspectable project page.",
        ];
  const evidence = [
    project.projectUrl ? "Live work" : null,
    project.githubRepoUrl ? "Repository" : null,
    project.metricLabel && project.metricValue
      ? `${project.metricValue} ${project.metricLabel}`
      : null,
    ...(project.primarySkills ?? []).slice(0, 2),
  ].filter((item): item is string => Boolean(item));
  const strongestArtifact =
    evidence.length > 0
      ? evidence.join(" / ")
      : project.description || "Open the work to see what shipped.";

  return (
    <FeaturedProjectProof
      title={project.title}
      claim={proofClaims[0] ?? project.description}
      href={href}
      actionLabel="Open work"
      artifactLabel="Strongest work signal"
      strongestArtifact={
        <div className="flex flex-col gap-3">
          {project.coBuilders && project.coBuilders.length > 0 ? (
            <p className="text-xs text-foreground-secondary">
              Built with{" "}
              {project.coBuilders
                .map((c) => (c.handle ? `@${c.handle}` : c.name))
                .join(", ")}
            </p>
          ) : null}
          <p>{strongestArtifact}</p>
          {proofClaims.length > 1 ? (
            <div className="flex flex-col gap-2 border-t border-border pt-3">
              {proofClaims.slice(1).map((claim) => (
                <p key={claim} className="text-foreground-secondary">
                  {claim}
                </p>
              ))}
            </div>
          ) : null}
          <p className="text-xs text-foreground-secondary">
            Current ask:{" "}
            {project.currentAsk || "Inspect the work and validate the project."}
          </p>
        </div>
      }
      className="rounded-shell"
    />
  );
}
