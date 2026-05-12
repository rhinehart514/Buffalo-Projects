import type { Project } from "@/types/accelerator";

function compact(value: string | undefined | null) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function bullet(value: string) {
  return `- ${compact(value)}`;
}

function evidenceLines(project: Project, href: string | null) {
  return [
    project.projectUrl ? bullet(`Live artifact: ${project.projectUrl}`) : null,
    project.githubRepoUrl
      ? bullet(`Repository: ${project.githubRepoUrl}`)
      : null,
    project.coverImageUrl
      ? bullet(`Visual proof: ${project.coverImageUrl}`)
      : null,
    href ? bullet(`Buffalo project proof: ${href}`) : null,
  ].filter((item): item is string => Boolean(item));
}

function proofClaimLines(project: Project) {
  if (project.proofStatements?.length) {
    return project.proofStatements.map((statement) => bullet(statement));
  }
  return [bullet("Add one statement explaining what this project proves.")];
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
  return `${slug || "project-proof"}.proof.md`;
}

export function projectProofMarkdown(project: Project, href: string | null) {
  const evidence = evidenceLines(project, href);
  const skills = skillLines(project);

  return [
    `# ${compact(project.title) || "Project proof"}`,
    "",
    "## Summary",
    compact(project.description) ||
      "Add a direct summary of what this project does.",
    "",
    "## What this proves",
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
    `## Proof: ${compact(project.title) || "Project"}`,
    "",
    compact(project.description) ||
      "A short summary of what this project does and why it matters.",
    "",
    "### What this proves",
    ...claims,
    "",
    "### Inspect it",
    ...(evidence.length > 0
      ? evidence
      : [
          bullet("Add a live artifact, repository, screenshot, or proof link."),
        ]),
    "",
  ].join("\n");
}
