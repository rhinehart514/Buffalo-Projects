import type { PublicProject } from "./publicTypes";

import { FeaturedProjectProof } from "@/components/ui-next";

interface FeaturedProofPacketProps {
  handle: string;
  project: PublicProject | undefined;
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
    project.projectUrl ? "Live artifact" : null,
    project.githubRepoUrl ? "Repository" : null,
    project.metricLabel && project.metricValue
      ? `${project.metricValue} ${project.metricLabel}`
      : null,
    ...(project.primarySkills ?? []).slice(0, 2),
  ].filter((item): item is string => Boolean(item));
  const openGapCount = [
    project.projectUrl ? null : "live artifact",
    project.githubRepoUrl ? null : "source link",
    project.currentAsk ? null : "reviewer ask",
    evidence.length > 0 ? null : "evidence",
  ].filter(Boolean).length;
  const strongestArtifact =
    evidence.length > 0
      ? evidence.join(" / ")
      : "This project still needs a live artifact, source link, metric, or vouch before it becomes strong reviewer proof.";

  return (
    <FeaturedProjectProof
      title={project.title}
      claim={proofClaims[0] ?? project.description}
      maker="Strongest public proof"
      href={href}
      readinessLabel={
        openGapCount > 0 ? "Needs proof repair" : "Reviewer ready"
      }
      evidenceCount={evidence.length}
      openGapCount={openGapCount}
      strongestArtifact={
        <div className="flex flex-col gap-3">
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
