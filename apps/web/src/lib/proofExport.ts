import { projectMdFileName, projectToMarkdown } from "@buffalo/projectmd";

import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import type { Project } from "@/types/accelerator";

function compact(value: string | undefined | null) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function bullet(value: string) {
  return `- ${compact(value)}`;
}

function evidenceLines(project: Project, href: string | null) {
  const seen = new Set<string>();
  const lines: string[] = [];

  const addLine = (label: string, value: string | undefined | null) => {
    const cleaned = compact(value);
    if (!cleaned || seen.has(cleaned)) {
      return;
    }
    seen.add(cleaned);
    lines.push(bullet(`${label}: ${cleaned}`));
  };

  addLine("Live artifact", project.projectUrl);
  addLine("Repository", project.githubRepoUrl);
  addLine("Visual evidence", project.coverImageUrl);
  for (const url of sanitizeEvidenceUrls(
    project.evidenceBindings?.customUrls,
  )) {
    addLine("Supporting artifact", url);
  }
  addLine("Buffalo project page", href);

  return lines;
}

function proofClaimLines(project: Project) {
  if (project.proofStatements?.length) {
    return project.proofStatements.map((statement) => bullet(statement));
  }
  return [bullet("Add one statement explaining what this project shows.")];
}

export function projectProofFileName(project: Project) {
  return projectMdFileName({
    id: project.id,
    slug: project.slug,
    title: project.title,
  });
}

export function projectProofMarkdown(project: Project, href: string | null) {
  return projectToMarkdown(project, href);
}

export function projectReadmeSnippet(project: Project, href: string | null) {
  const evidence = evidenceLines(project, href);
  const claims = proofClaimLines(project);

  return [
    `## Project: ${compact(project.title) || "Untitled"}`,
    "",
    compact(project.description) ||
      "A short summary of what this project does and why it matters.",
    "",
    "### What this shows",
    ...claims,
    "",
    "### Inspect it",
    ...(evidence.length > 0
      ? evidence
      : [
          bullet(
            "Add a live artifact, repository, screenshot, or project link.",
          ),
        ]),
    "",
  ].join("\n");
}
