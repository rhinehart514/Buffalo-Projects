// What a person's Background gives the matchers: each past role as something
// published roles can be read against, and their own lines as the work side of
// a skill fit. Used only for the owner's own matches; nothing here is shown to
// anyone else.

import type { Background } from "./contracts";

import type { MatchSource } from "@/projects/matchingEvidence";
import {
  extractSkillEvidence,
  type EntryForSkills,
} from "@/projects/skills/extract";
import type { ShownSkill } from "@/projects/skills/model";
import { skillLabel } from "@/projects/skills/vocabulary";

/** The id a Background line is cited by, the way a WorkEntry's id is. */
export const BACKGROUND_PROJECT = "background";

/** One source per past role, so one long career can't crowd out the rest. */
export function backgroundSources(background: Background): MatchSource[] {
  return background.roles.map((role, index) => ({
    projectId: null,
    title: role.title,
    text: [role.title, role.title, index === 0 ? role.at : null],
  }));
}

/**
 * Skills the person's own lines show, ready for the skill matcher. A line
 * counts when it says they did the work, or when it sits under their own
 * Skills heading (weaker, as a project's listed skills are).
 */
export function backgroundSkills(background: Background): ShownSkill[] {
  if (background.saidAt === null) {
    return [];
  }
  const occurredAt = new Date(background.saidAt);
  const listed = new Set(background.listed);
  const entries = background.lines.map((line, index): EntryForSkills => {
    const entry: EntryForSkills = {
      id: `background#${index}`,
      title: line,
      source: "manual",
      visibility: "private",
      occurredAt,
    };
    // A line under their own Skills heading is weak evidence, like a project's listed skills.
    if (listed.has(line)) {
      entry.projectId = BACKGROUND_PROJECT;
    }
    return entry;
  });
  const evidence = extractSkillEvidence(entries, [
    {
      id: BACKGROUND_PROJECT,
      title: "Skills",
      primarySkills: background.listed,
    },
  ]);
  const bySkill = new Map<string, ShownSkill>();
  for (const line of evidence) {
    const known = bySkill.get(line.skill);
    if (known) {
      known.evidence.push(line);
      continue;
    }
    bySkill.set(line.skill, {
      skill: line.skill,
      label: skillLabel(line.skill),
      strength: "shown",
      confirmedAt: background.saidAt,
      audiences: [],
      evidence: [line],
      vouches: [],
    });
  }
  // A line that shows the work first, a listed one after.
  for (const skill of bySkill.values()) {
    skill.evidence.sort(
      (a, b) =>
        Number(a.support !== "work-line") - Number(b.support !== "work-line"),
    );
  }
  return [...bySkill.values()];
}
