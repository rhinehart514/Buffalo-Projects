import type { PublicProofVisibility } from "@/components/ui-next";
import type { Builder, Project, Vouch, WorkEntry } from "@/types/accelerator";

export function defaultProofStatements({
  project,
  workEntries,
  vouches,
}: {
  project: Project;
  workEntries: WorkEntry[];
  vouches: Vouch[];
}) {
  if (project.proofStatements?.length) {
    return project.proofStatements;
  }

  const statements: string[] = [];
  if (project.projectUrl) {
    statements.push("Shipped an inspectable project that reviewers can open.");
  }
  if (
    project.githubRepoUrl ||
    workEntries.some((entry) => entry.source.startsWith("github"))
  ) {
    statements.push("Connected implementation activity to the project record.");
  }
  if (workEntries.length > 0) {
    statements.push("Documented progress through evidence-backed work logs.");
  }
  if (vouches.length > 0) {
    statements.push(
      "Collected external validation tied to the builder's work.",
    );
  }
  if (project.metricLabel && project.metricValue) {
    statements.push(
      `Reported a concrete outcome: ${project.metricValue} ${project.metricLabel}.`,
    );
  }
  return statements;
}

export function getContactLink(builder: Builder) {
  const links = builder.socialLinks;
  if (links?.linkedin) {
    return { href: links.linkedin, label: "Contact on LinkedIn" };
  }
  if (links?.website) {
    return { href: links.website, label: "Contact / collaborate" };
  }
  if (links?.github) {
    return { href: links.github, label: "View GitHub" };
  }
  if (links?.twitter) {
    return { href: links.twitter, label: "Contact on X" };
  }
  return null;
}

export function publicProofVisibility(project: Project): PublicProofVisibility {
  if (project.privacy === "public") {
    return "public";
  }
  if (project.privacy === "link") {
    return "link-only";
  }
  return "private";
}

export interface InspectStep {
  label: string;
  detail: string;
}

export function getInspectSteps({
  project,
  proofStatements,
  workEntries,
  vouches,
  hasMetric,
  supportingUrls,
}: {
  project: Project;
  proofStatements: string[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
  hasMetric: boolean;
  supportingUrls: string[];
}): InspectStep[] {
  const steps: InspectStep[] = [];

  if (project.projectUrl) {
    steps.push({
      label: "Try the live artifact",
      detail: "Open the working project before reading the claims.",
    });
  }
  if (project.githubRepoUrl) {
    steps.push({
      label: "Inspect the source",
      detail: "Check implementation evidence and recent technical choices.",
    });
  }
  if (supportingUrls.length > 0) {
    steps.push({
      label: "Review supporting artifacts",
      detail: "Open the docs, decks, prototypes, or research behind the claim.",
    });
  }
  if (proofStatements.length > 0) {
    steps.push({
      label: "Scan project claims",
      detail: "See what this builder says the work demonstrates.",
    });
  }
  if (hasMetric) {
    steps.push({
      label: "Review the outcome",
      detail: "Look for the concrete signal attached to the work.",
    });
  }
  if (vouches.length > 0) {
    steps.push({
      label: "Read witness context",
      detail: "Use external validation to check what was observed.",
    });
  }
  if (workEntries.length > 0) {
    steps.push({
      label: "Trace the work log",
      detail: "Follow the captured activity behind the project page.",
    });
  }

  return steps.length > 0
    ? steps.slice(0, 4)
    : [
        {
          label: "Read the project summary",
          detail: "Start with the builder's context, then ask for evidence.",
        },
      ];
}
