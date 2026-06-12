import type { Track } from "@/types/domain";

// The blocks a public record is composed of. Autonomy comes from arranging and
// showing/hiding these — never a blank canvas — so the page can't be made ugly.
export const PROOF_PAGE_SECTIONS = [
  "journey",
  "projects",
  "vouches",
  "github-activity",
  "metrics",
  "building-toward",
  "opportunities",
  "languages",
  "top-repos",
] as const;

export type ProofPageSection = (typeof PROOF_PAGE_SECTIONS)[number];

// Ecosystem-neutral labels. The record serves founders, operators, designers,
// researchers and community builders — not only coders — so the block names
// describe work, not code. ("Journey" is banned as a section name per
// WORK-SPEC §1 → "Work timeline".)
export const SECTION_LABELS: Record<ProofPageSection, string> = {
  journey: "Work timeline",
  projects: "Projects",
  vouches: "Witnessed work",
  metrics: "Impact",
  "building-toward": "Building toward",
  opportunities: "Current ask",
  "github-activity": "GitHub activity",
  languages: "Languages",
  "top-repos": "Top repos",
};

// One-line descriptions for the block library, so a non-coder understands what
// each block is for.
export const SECTION_DESCRIPTIONS: Record<ProofPageSection, string> = {
  journey: "What you've shipped, in the order it happened",
  projects: "The things you've built or run",
  vouches: "People who saw the work happen",
  metrics: "A number that shows the impact",
  "building-toward":
    "Buffalo grants, programs, and rooms your record fits next",
  opportunities: "What you're looking for next",
  "github-activity": "Recent commits and releases",
  languages: "Languages you work in",
  "top-repos": "Your strongest repositories",
};

// Code is one kind of evidence, never the spine — these blocks render only when
// the builder's work is code and sit last in any default order.
export const DEV_SECTIONS: ReadonlySet<ProofPageSection> = new Set([
  "github-activity",
  "languages",
  "top-repos",
]);

/**
 * Role-aware default order so a new builder gets a fitting, beautiful page with
 * zero edits. Same block set for everyone — only the emphasis differs:
 * operators/founders lead with projects, validation and impact and bury the
 * dev blocks; coders surface GitHub higher. The timeline stays the hero.
 */
export function defaultSectionOrder(track?: Track): ProofPageSection[] {
  if (track === "operator") {
    return [
      "journey",
      "projects",
      "vouches",
      "metrics",
      "building-toward",
      "opportunities",
      "github-activity",
      "languages",
      "top-repos",
    ];
  }
  // "builder" (default) — a maker who often ships code; surface GitHub above
  // the softer sections, dev breakdowns still last.
  return [
    "journey",
    "projects",
    "github-activity",
    "vouches",
    "metrics",
    "building-toward",
    "opportunities",
    "languages",
    "top-repos",
  ];
}

export interface SectionItem {
  id: ProofPageSection;
  visible: boolean;
}

/**
 * Parse a stored `sectionOrder` (entries optionally prefixed with "-" to mark
 * hidden) into an ordered, de-duplicated list of blocks with visibility. When
 * no order is stored, falls back to the role-aware default. Any section missing
 * from a stored order is appended visible, so new blocks never silently vanish.
 */
export function parseSectionOrder(
  raw: string[] | undefined,
  track?: Track,
): SectionItem[] {
  const all = [...PROOF_PAGE_SECTIONS];
  const fallback = defaultSectionOrder(track);
  const source = raw && raw.length > 0 ? raw : fallback;

  const result: SectionItem[] = [];
  const seen = new Set<string>();

  for (const entry of source) {
    const hidden = typeof entry === "string" && entry.startsWith("-");
    const id = (hidden ? entry.slice(1) : entry) as ProofPageSection;
    if (all.includes(id) && !seen.has(id)) {
      result.push({ id, visible: !hidden });
      seen.add(id);
    }
  }

  for (const id of fallback) {
    if (!seen.has(id)) {
      result.push({ id, visible: true });
      seen.add(id);
    }
  }

  return result;
}

/** Serialize back to the stored `sectionOrder` shape ("-id" = hidden). */
export function sectionItemsToOrder(items: SectionItem[]): string[] {
  return items.map((item) => (item.visible ? item.id : `-${item.id}`));
}
