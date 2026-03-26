export const PROOF_PAGE_SECTIONS = [
  "languages",
  "top-repos",
  "projects",
  "project-thinking",
  "vouches",
  "journey",
  "github-activity",
  "metrics",
  "opportunities",
] as const;

export type ProofPageSection = (typeof PROOF_PAGE_SECTIONS)[number];

export const SECTION_LABELS: Record<ProofPageSection, string> = {
  languages: "Languages",
  "top-repos": "Top Repos",
  projects: "Projects",
  "project-thinking": "Project Thinking",
  vouches: "Vouches",
  journey: "Journey",
  "github-activity": "GitHub Activity",
  metrics: "Metrics",
  opportunities: "Opportunities",
};
