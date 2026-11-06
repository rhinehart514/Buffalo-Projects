// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILL MATCHES
// Reads a Builder's Shown skills against the Skill requirements of published
// Openings. A match exists only when both quotes exist: the posting's quote
// for the requirement and the Builder's own WorkEntry line. Credentials are
// never matched from work; a posting that requires one says so plainly.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type {
  ReachableSkill,
  SkillJobMatch,
  SkillRequirementMatch,
  UnmetRequirement,
} from "./projectMatchContract";
import {
  applicationUrl,
  employerName,
  formatJobValue,
  jobPath,
  publicLocationName,
} from "./publicPresentation";
import type { PublishedJob } from "./publishedSnapshot";
import type { JobSkill } from "./schema";

import {
  isCredential,
  skillGroup,
  skillLabel,
  type ShownSkill,
} from "@/projects/skills";

const WEIGHT = { required: 3, preferred: 2, mentioned: 1 } as const;

/** One posting's requirements, one per tag, keeping the strongest ask. */
function requirementsOf(job: PublishedJob): JobSkill[] {
  const byTag = new Map<string, JobSkill>();
  for (const skill of job.facts.skills) {
    const current = byTag.get(skill.value);
    if (!current || WEIGHT[skill.requirement] > WEIGHT[current.requirement]) {
      byTag.set(skill.value, skill);
    }
  }
  return [...byTag.values()];
}

function unmet(skill: JobSkill): UnmetRequirement {
  return {
    skill: skill.value,
    label: skillLabel(skill.value),
    requirement: skill.requirement,
    postingQuote: skill.quote,
  };
}

/**
 * Openings asking for Skills the Builder has shown, strongest first. Pass the
 * Builder's own Shown skills (every line they wrote); this result is only
 * ever returned to that Builder.
 */
export function matchShownSkills(
  shown: readonly ShownSkill[],
  jobs: readonly PublishedJob[],
  limit = 6,
): SkillJobMatch[] {
  const bySkill = new Map(
    shown
      .filter(
        (skill) => !isCredential(skill.skill) && skill.evidence.length > 0,
      )
      .map((skill) => [skill.skill, skill]),
  );
  if (bySkill.size === 0) {
    return [];
  }

  const scored = jobs.flatMap((job) => {
    const requirements = requirementsOf(job);
    const skills: SkillRequirementMatch[] = [];
    let score = 0;
    for (const requirement of requirements) {
      const mine = bySkill.get(requirement.value);
      const line = mine?.evidence[0];
      if (!mine || !line || isCredential(requirement.value)) {
        continue;
      }
      skills.push({
        skill: requirement.value,
        label: mine.label,
        requirement: requirement.requirement,
        postingQuote: requirement.quote,
        work: {
          line: line.line,
          entryId: line.entryId,
          projectId: line.projectId,
          occurredAt: line.occurredAt,
        },
        vouched: mine.strength === "vouched",
      });
      score +=
        WEIGHT[requirement.requirement] + (mine.strength === "vouched" ? 1 : 0);
    }
    if (skills.length === 0) {
      return [];
    }
    skills.sort(
      (a, b) =>
        WEIGHT[b.requirement] - WEIGHT[a.requirement] ||
        a.label.localeCompare(b.label),
    );
    const credentials = requirements
      .filter(
        (requirement) =>
          isCredential(requirement.value) &&
          requirement.requirement !== "mentioned",
      )
      .map(unmet);
    const notShownYet = requirements
      .filter(
        (requirement) =>
          !isCredential(requirement.value) &&
          !bySkill.has(requirement.value) &&
          requirement.requirement !== "mentioned",
      )
      .map(unmet);
    const match: SkillJobMatch = {
      jobId: job.id ?? jobPath(job),
      jobTitle: job.title ?? "Untitled opening",
      employer: employerName(job),
      location: publicLocationName(job),
      kind: formatJobValue(job.opportunityKind),
      path: jobPath(job),
      applicationUrl: applicationUrl(job),
      checkedAt: job.checkedAt,
      skills,
      credentials,
      notShownYet,
    };
    // A required credential the Builder may not hold ranks a match lower, never hides it.
    const penalty = credentials.some((item) => item.requirement === "required")
      ? 1
      : 0;
    return [{ match, score: score - penalty }];
  });

  scored.sort(
    (a, b) =>
      b.score - a.score || a.match.jobTitle.localeCompare(b.match.jobTitle),
  );
  return scored.slice(0, limit).map(({ match }) => match);
}

// ── One step away ───────────────────────────────────────────────────────

const MIN_ALONGSIDE = 3;

function evidenceToAdd(tag: string, label: string): string {
  switch (skillGroup(tag)) {
    case "software":
      return `Add a line to a work entry saying what you built or changed with ${label}, and link the commit or file.`;
    case "office":
      return `Add a line saying what you made in ${label}, and attach the file to that entry.`;
    case "design-media":
      return `Attach the ${label} file or a screenshot to the entry it came from, with a line saying what you made.`;
    case "health":
      return `Add a line saying where you did ${label} work and what it was for, without patient details.`;
    case "trades":
      return `Add a line saying what you made or fixed with ${label}, with a photo of the result.`;
    case "languages":
      return `Add a line saying where you used ${label} with someone, and what it was for.`;
    default:
      return `Add a line saying where you applied ${label} and what it changed.`;
  }
}

export interface ReachableInput {
  /** Confirmed Skills with current evidence. */
  shown: readonly string[];
  /** Found in work, not yet confirmed: already one tap away, so not repeated here. */
  suggested: readonly string[];
  /** Tags the Builder's Projects list as primary skills, with the first Project listing each. */
  projectListed: ReadonlyMap<string, { id: string; title: string }>;
  jobs: readonly PublishedJob[];
  limit?: number;
}

/**
 * Skills many Openings ask for that sit next to the Builder's work: either a
 * Project already lists them without a supporting line, or Openings that ask
 * for something the Builder shows ask for them too. Credentials are excluded:
 * work can't show one, so no evidence suggestion would be honest.
 */
export function reachableSkills(input: ReachableInput): ReachableSkill[] {
  const shown = new Set(input.shown);
  const suggested = new Set(input.suggested);
  const known = new Set([...shown, ...suggested]);
  if (known.size === 0 && input.projectListed.size === 0) {
    return [];
  }

  const demand = new Map<string, number>();
  const together = new Map<string, Map<string, number>>();
  for (const job of input.jobs) {
    const tags = [...new Set(job.facts.skills.map((skill) => skill.value))];
    const mine = tags.filter((tag) => known.has(tag));
    for (const tag of tags) {
      demand.set(tag, (demand.get(tag) ?? 0) + 1);
      if (known.has(tag)) {
        continue;
      }
      const counts = together.get(tag) ?? new Map<string, number>();
      for (const other of mine) {
        counts.set(other, (counts.get(other) ?? 0) + 1);
      }
      together.set(tag, counts);
    }
  }

  const candidates = [...demand.keys()].flatMap((tag) => {
    if (known.has(tag) || isCredential(tag)) {
      return [];
    }
    const project = input.projectListed.get(tag) ?? null;
    const best = [...(together.get(tag)?.entries() ?? [])].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0];
    const alongside =
      best && best[1] >= MIN_ALONGSIDE
        ? { skill: best[0], label: skillLabel(best[0]), openings: best[1] }
        : null;
    if (!project && !alongside) {
      return [];
    }
    const label = skillLabel(tag);
    const advice = evidenceToAdd(tag, label);
    const reachable: ReachableSkill = {
      skill: tag,
      label,
      openings: demand.get(tag) ?? 0,
      alongside,
      project,
      suggestion: project
        ? `${project.title} lists ${label}, but no line in your work shows it yet. ${advice}`
        : advice,
    };
    const score = (alongside?.openings ?? 0) + (project ? 1000 : 0);
    return [{ reachable, score }];
  });

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.reachable.openings - a.reachable.openings ||
      a.reachable.label.localeCompare(b.reachable.label),
  );
  return candidates
    .slice(0, input.limit ?? 3)
    .map(({ reachable }) => reachable);
}
