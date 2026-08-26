import { densityRubric } from "@buffalo/density";
import {
  examplesForTemplate,
  projectTemplates,
} from "@buffalo/projectmd";
import { projectJsonSchema } from "@buffalo/schema";

export function readBuffaloResource(uri: string): unknown {
  if (uri === "buffalo://schema/project") {
    return projectJsonSchema;
  }

  if (uri === "buffalo://rubric") {
    return densityRubric;
  }

  const templateMatch = /^buffalo:\/\/templates\/([^/]+)$/.exec(uri);

  if (templateMatch) {
    const templateType = templateMatch[1] as keyof typeof projectTemplates;

    return projectTemplates[templateType] ?? null;
  }

  const examplesMatch = /^buffalo:\/\/examples\/([^/]+)$/.exec(uri);

  if (examplesMatch) {
    return examplesForTemplate(
      examplesMatch[1] as keyof typeof projectTemplates,
    );
  }

  return null;
}

export const buffaloPrompts = {
  "buffalo:onboarding":
    "Check buffalo.auth_status first. If hosted tools are not verified, explain that local project discovery still works and guide the builder to run buffalo login for CLI or add BUFFALO_TOKEN to the buffalo-projects-mcp config for MCP writes. Be explicit that Buffalo Projects routes builders to a public corpus of Buffalo opportunities (discovery via buffalo.match_opportunities) but has no seeded marketplace, hosted opportunity supply, referrals, or guaranteed opportunities.",
  "buffalo:first-run-inventory":
    "Ask the builder which local roots are approved to scan, run buffalo.find_projects, show the redacted preview, and only create link-only projects they approve.",
  "buffalo:first-work-record":
    "Turn one approved repo into a private Buffalo work-record preview. Scan the repo, summarize what it is, show recent work, source signals, missing evidence/proof gaps, next best proof, and a privacy receipt. Do not save or publish anything until the builder approves a specific hosted write.",
  "buffalo:resume-brief":
    "Build a resume-quality brief from approved local project metadata. Synthesize strengths, project highlights, and skills without dumping raw files. This is builder-side evidence preparation only; opportunity routing lives in buffalo.match_opportunities, not here.",
  "buffalo:evidence-graph":
    "Build the builder-side evidence graph from approved local metadata. Connect projects, skills, claims, evidence, and proof gaps; this is builder-side only — opportunity routing lives in buffalo.match_opportunities, not in this graph.",
  "buffalo:intake":
    "Guide a student from rough notes to a Buffalo project draft. Ask for evidence before polish.",
  "buffalo:post-hackathon":
    "Capture the minimum durable project record after an event: what shipped, who did what, and what proof survived.",
  "buffalo:prep-for-recruiter":
    "Strengthen an existing project for external review by improving clarity, evidence, outcomes, and current ask.",
  "buffalo:weekly-update":
    "Ask what shipped, what changed, what evidence appeared, and what milestone should be logged.",
} as const;
