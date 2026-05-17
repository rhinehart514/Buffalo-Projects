import type { Project } from "@buffalo/schema";

function compact(value: string | undefined | null): string {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function bullet(value: string): string {
  return `- ${compact(value)}`;
}

function cleanUrl(value: string | undefined | null): string | undefined {
  if (!value) {
    return undefined;
  }
  try {
    return new URL(value).toString();
  } catch {
    return undefined;
  }
}

function unique(values: Array<string | undefined>): string[] {
  return [...new Set(values.map(compact).filter(Boolean))];
}

function evidenceLines(project: Project, href?: string | null): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];

  const addLine = (label: string, value: string | undefined | null) => {
    const cleaned = cleanUrl(value);
    if (!cleaned || seen.has(cleaned)) {
      return;
    }
    seen.add(cleaned);
    lines.push(bullet(`${label}: ${cleaned}`));
  };

  addLine("Live artifact", project.projectUrl);
  addLine("Repository", project.githubRepoUrl);
  addLine("Visual evidence", project.coverImageUrl);

  for (const url of unique(project.evidenceBindings?.customUrls ?? [])) {
    addLine("Supporting artifact", url);
  }

  addLine("Buffalo project page", href);

  return lines;
}

export function projectMdFileName(project: Pick<Project, "id" | "slug" | "title">): string {
  const slug = compact(project.slug || project.title || project.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${slug || "project-page"}.project.md`;
}

export function projectToMarkdown(project: Project, href?: string | null): string {
  const evidence = evidenceLines(project, href);
  const skills = project.skillEvidence?.length
    ? project.skillEvidence.map((item) => `${item.skill}: ${item.evidence}`)
    : (project.primarySkills ?? []);

  return [
    `# ${compact(project.title) || "Project page"}`,
    "",
    "## Summary",
    compact(project.description) ||
      "Add a direct summary of what this project does.",
    "",
    "## What this shows",
    ...(project.proofStatements?.length
      ? project.proofStatements.map(bullet)
      : [bullet("Add one statement explaining what this project shows.")]),
    "",
    "## Evidence",
    ...(evidence.length
      ? evidence
      : [bullet("Add a demo, repo, screenshot, doc, or metric.")]),
    "",
    "## Skills demonstrated",
    ...(skills.length
      ? skills.map(bullet)
      : [bullet("Add skills backed by evidence.")]),
    "",
    "## Current ask",
    compact(project.currentAsk) ||
      "Add the next action you want from a reviewer.",
    "",
  ].join("\n");
}
