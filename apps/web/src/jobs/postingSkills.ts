import type { JobSkill } from "./schema";
import { JOB_SKILL_VOCABULARY } from "./skills";

import { skillLabel } from "@/projects/skills";

export type SkillRequirement = JobSkill["requirement"];

/** One quoted passage and the skills Jev read from it. */
export interface QuotedSkills {
  /** The posting's own words, trimmed to the lines that name the skills. */
  quote: string;
  labels: string[];
}

export interface PostingSkillGroup {
  requirement: SkillRequirement;
  quotes: QuotedSkills[];
}

const ORDER: readonly SkillRequirement[] = [
  "required",
  "preferred",
  "mentioned",
];
const WEIGHT = { required: 3, preferred: 2, mentioned: 1 } as const;
const PATTERNS = new Map(
  JOB_SKILL_VOCABULARY.map((term) => [term.tag, term.pattern]),
);

/** A quoted line as a reader sees it: no list marker, no Markdown emphasis. */
function plainLine(line: string): string {
  return line
    .replace(/^\s*(?:[*+-]|\d+[.)])\s+/u, "")
    .replace(/\*\*|__/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * The lines of a skill's quote that name it. Quotes are spans code proposed
 * around a mention, so they can carry a neighboring bullet; the whole quote
 * stands when no single line names the skill.
 */
export function skillSentence(
  skill: Pick<JobSkill, "value" | "quote">,
): string {
  const lines = skill.quote.split(/\n+/u).map(plainLine).filter(Boolean);
  const pattern = PATTERNS.get(skill.value);
  const naming = pattern ? lines.filter((line) => pattern.test(line)) : [];
  return (naming.length ? naming : lines).join(" ");
}

/**
 * A posting's skills grouped by how it asks for them, strongest first. A tag
 * read more than once keeps its strongest ask; skills read from the same
 * passage share it, so each quote appears once per group.
 */
export function postingSkillGroups(
  skills: readonly JobSkill[],
): PostingSkillGroup[] {
  const strongest = new Map<string, JobSkill>();
  for (const skill of skills) {
    const current = strongest.get(skill.value);
    if (!current || WEIGHT[skill.requirement] > WEIGHT[current.requirement]) {
      strongest.set(skill.value, skill);
    }
  }
  return ORDER.flatMap((requirement) => {
    const byQuote = new Map<string, string[]>();
    for (const skill of strongest.values()) {
      if (skill.requirement !== requirement) {
        continue;
      }
      const quote = skillSentence(skill);
      byQuote.set(quote, [
        ...(byQuote.get(quote) ?? []),
        skillLabel(skill.value),
      ]);
    }
    return byQuote.size
      ? [
          {
            requirement,
            quotes: [...byQuote].map(([quote, labels]) => ({ quote, labels })),
          },
        ]
      : [];
  });
}
