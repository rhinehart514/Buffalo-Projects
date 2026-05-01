import type {
  Builder,
  Milestone,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

export type ReadinessLevel = "Strong" | "Medium" | "Missing";

export interface ReadinessItem {
  label: string;
  level: ReadinessLevel;
  detail: string;
}

export function entriesForProject(entries: WorkEntry[], projectId: string) {
  return entries.filter((entry) => entry.projectId === projectId);
}

export function milestonesForProject(
  milestones: Milestone[],
  projectId: string,
) {
  return milestones.filter((milestone) => milestone.projectId === projectId);
}

export function vouchesForProject(vouches: Vouch[], projectId: string) {
  return vouches.filter(
    (vouch) => !vouch.projectId || vouch.projectId === projectId,
  );
}

export function deriveProofStatements({
  project,
  milestones,
  entries,
  vouches,
}: {
  project: Project;
  milestones: Milestone[];
  entries: WorkEntry[];
  vouches: Vouch[];
}) {
  if (project.proofStatements?.length) {
    return project.proofStatements;
  }

  const statements: string[] = [];
  if (project.projectUrl) {
    statements.push(
      "Shipped an inspectable project that reviewers can open and test.",
    );
  }
  if (
    project.githubRepoUrl ||
    entries.some((entry) => entry.source.startsWith("github"))
  ) {
    statements.push(
      "Connected implementation activity to the public project record.",
    );
  }
  if (milestones.length > 0) {
    statements.push("Showed progress over time through milestone evidence.");
  }
  if (vouches.length > 0) {
    statements.push(
      "Collected third-party validation from someone who saw the work.",
    );
  }
  if (project.metricLabel && project.metricValue) {
    statements.push(
      `Reported a concrete outcome: ${project.metricValue} ${project.metricLabel}.`,
    );
  }
  return statements.length > 0
    ? statements
    : ["Clarified the project direction and started a proof record."];
}

export function deriveReadiness({
  project,
  milestones,
  entries,
  vouches,
}: {
  project: Project;
  milestones: Milestone[];
  entries: WorkEntry[];
  vouches: Vouch[];
}): ReadinessItem[] {
  return [
    {
      label: "Clarity",
      level: project.title && project.description ? "Strong" : "Medium",
      detail: project.description
        ? "The page explains what is being built."
        : "Add a short description so reviewers understand the project quickly.",
    },
    {
      label: "Evidence",
      level:
        project.projectUrl || project.githubRepoUrl || entries.length > 0
          ? "Strong"
          : "Missing",
      detail:
        project.projectUrl || project.githubRepoUrl || entries.length > 0
          ? "At least one inspectable artifact is linked."
          : "Add a demo, repo, screenshot, metric, or work entry.",
    },
    {
      label: "Recency",
      level:
        milestones.length > 0 || project.lastActiveAt ? "Medium" : "Missing",
      detail:
        milestones.length > 0
          ? "The project has a milestone-backed progress record."
          : project.lastActiveAt
            ? "The project has an activity timestamp."
            : "Add a recent milestone or evidence item.",
    },
    {
      label: "Technical proof",
      level:
        project.githubRepoUrl ||
        entries.some((entry) => entry.source.startsWith("github"))
          ? "Strong"
          : "Missing",
      detail:
        project.githubRepoUrl ||
        entries.some((entry) => entry.source.startsWith("github"))
          ? "GitHub evidence is available for reviewers."
          : "Connect a repo or explain the technical implementation.",
    },
    {
      label: "External validation",
      level: vouches.length > 0 ? "Strong" : "Missing",
      detail:
        vouches.length > 0
          ? "The project has a vouch or validation signal."
          : "Ask a user, mentor, classmate, or collaborator to vouch.",
    },
    {
      label: "Application readiness",
      level:
        project.privacy === "public" || project.privacy === "link"
          ? "Medium"
          : "Missing",
      detail:
        project.privacy === "public" || project.privacy === "link"
          ? "The page can be shared outside the app."
          : "Publish the project or set it to link-only before sending.",
    },
  ];
}

export function nextBestAction(items: ReadinessItem[]) {
  const missing = items.find((item) => item.level === "Missing");
  if (missing) {
    return missing.detail;
  }
  const medium = items.find((item) => item.level === "Medium");
  return medium?.detail ?? "Share the proof page and watch for useful signals.";
}

export function deriveApplicationAssets({
  builder,
  project,
  proofStatements,
}: {
  builder: Builder;
  project: Project;
  proofStatements: string[];
}) {
  const projectName = project.title || "this project";
  const firstProof =
    proofStatements[0] ?? "built and documented a real project";
  return {
    resumeBullet:
      project.applicationAssets?.resumeBullet ??
      `Built ${projectName}, ${firstProof.charAt(0).toLowerCase()}${firstProof.slice(1)}`,
    linkedinDescription:
      project.applicationAssets?.linkedinDescription ??
      `${builder.name} is building ${projectName}. ${project.description || firstProof}`,
    internshipParagraph:
      project.applicationAssets?.internshipParagraph ??
      `I would use ${projectName} as proof of my ability to move from idea to artifact. ${firstProof}`,
    grantSummary:
      project.applicationAssets?.grantSummary ??
      `${projectName} is an active project with documented evidence, milestones, and a public proof page.`,
    founderProgramBlurb:
      project.applicationAssets?.founderProgramBlurb ??
      `${projectName} shows the builder can ship, document progress, and expose work to review.`,
    coldEmailSnippet:
      project.applicationAssets?.coldEmailSnippet ??
      `I am building ${projectName} and put together a short proof page showing what has shipped and what the work proves.`,
    interviewTalkingPoints: project.applicationAssets
      ?.interviewTalkingPoints ?? [
      `What problem ${projectName} solves`,
      "The implementation choices and tradeoffs",
      "What evidence shows the project is real",
      "What changed after feedback or usage",
    ],
  };
}
