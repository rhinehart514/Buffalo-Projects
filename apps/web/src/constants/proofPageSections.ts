// Default order: Journey is the hero (second after identity).
// GitHub-specific sections (languages, top-repos) are last — most builders
// aren't devs, and these only render when GitHub is connected.
export const PROOF_PAGE_SECTIONS = [
  "journey",
  "projects",
  "vouches",
  "github-activity",
  "metrics",
  "opportunities",
  "languages",
  "top-repos",
] as const;

export type ProofPageSection = (typeof PROOF_PAGE_SECTIONS)[number];

export const SECTION_LABELS: Record<ProofPageSection, string> = {
  languages: "Languages",
  "top-repos": "Top Repos",
  projects: "Projects",
  vouches: "Vouches",
  journey: "Timeline",
  "github-activity": "GitHub Activity",
  metrics: "Metrics",
  opportunities: "Opportunities",
};
