import type { Project } from "@buffalo/schema";

export interface DensityReport {
  score: number;
  strengths: string[];
  gaps: string[];
}

const checks = [
  {
    points: 15,
    strength: "Clear summary",
    gap: "Add a specific summary of what was built and why it matters.",
    passes: (project: Project) => project.description.trim().length >= 80,
  },
  {
    points: 15,
    strength: "Inspectable artifact",
    gap: "Add a live artifact, repository, screenshot, deck, notebook, or doc.",
    passes: (project: Project) =>
      Boolean(project.projectUrl || project.githubRepoUrl || project.coverImageUrl),
  },
  {
    points: 15,
    strength: "Proof-backed claims",
    gap: "Add proof statements that explain what the project demonstrates.",
    passes: (project: Project) => (project.proofStatements?.length ?? 0) >= 2,
  },
  {
    points: 15,
    strength: "Skills tied to evidence",
    gap: "Tie skills to concrete evidence, not just tags.",
    passes: (project: Project) =>
      (project.skillEvidence?.length ?? 0) > 0 ||
      (project.primarySkills?.length ?? 0) >= 3,
  },
  {
    points: 10,
    strength: "Project type is legible",
    gap: "Choose a category so reviewers know how to read the work.",
    passes: (project: Project) => Boolean(project.category),
  },
  {
    points: 10,
    strength: "Progress stage is visible",
    gap: "Add the current project stage.",
    passes: (project: Project) => Boolean(project.stage),
  },
  {
    points: 10,
    strength: "Current ask is actionable",
    gap: "Add the next action you want from a reviewer.",
    passes: (project: Project) => (project.currentAsk?.trim().length ?? 0) >= 20,
  },
  {
    points: 10,
    strength: "Recent enough to trust",
    gap: "Update the project so viewers know it is still alive.",
    passes: (project: Project) =>
      Date.now() - project.lastActiveAt.getTime() <= 1000 * 60 * 60 * 24 * 45,
  },
];

export function scoreProjectDensity(project: Project): DensityReport {
  const strengths: string[] = [];
  const gaps: string[] = [];
  let score = 0;

  for (const check of checks) {
    if (check.passes(project)) {
      score += check.points;
      strengths.push(check.strength);
    } else {
      gaps.push(check.gap);
    }
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    strengths,
    gaps,
  };
}
