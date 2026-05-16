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

function skillLines(project: Project) {
  if (project.skillEvidence?.length) {
    return project.skillEvidence.map((item) =>
      bullet(`${item.skill}: ${item.evidence}`),
    );
  }
  return (project.primarySkills ?? []).map((skill) => bullet(skill));
}

export function projectProofFileName(project: Project) {
  const slug = compact(project.slug || project.title || project.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "project-page"}.project.md`;
}

export function projectProofMarkdown(project: Project, href: string | null) {
  const evidence = evidenceLines(project, href);
  const skills = skillLines(project);

  return [
    `# ${compact(project.title) || "Project page"}`,
    "",
    "## Summary",
    compact(project.description) ||
      "Add a direct summary of what this project does.",
    "",
    "## What this shows",
    ...proofClaimLines(project),
    "",
    "## Evidence",
    ...(evidence.length > 0
      ? evidence
      : [bullet("Add a demo, repo, screenshot, doc, or metric.")]),
    "",
    "## Skills demonstrated",
    ...(skills.length > 0
      ? skills
      : [bullet("Add skills backed by evidence.")]),
    "",
    "## Current ask",
    compact(project.currentAsk) ||
      "Add the next action you want from a reviewer.",
    "",
  ].join("\n");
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
