import "server-only";

import type { JobMatch, SkillJobMatch } from "./projectMatchContract";
import { matchJobs } from "./projectMatches";
import {
  employerName,
  formatJobValue,
  jobPath,
  publicLocationName,
} from "./publicPresentation";
import type { PublishedJob } from "./publishedSnapshot";
import { getPublicJobs } from "./read";
import { matchShownSkills } from "./skillMatches";

import type { Background } from "@/background/contracts";
import { backgroundSkills, backgroundSources } from "@/background/matching";
import { getBuilder } from "@/builders/service";
import {
  builderMatchSources,
  type MatchSource,
} from "@/projects/matchingEvidence";
import { getBuilderProjects } from "@/projects/repository";
import type { ShownSkill } from "@/projects/skills";
import { skillsService } from "@/projects/skills/server";
import type { WantKind } from "@/wants/contracts";

/** What else the person said about themselves, read by the caller's own owners. */
export interface OwnMatchContext {
  readonly background?: Background | undefined;
  readonly wants?: readonly WantKind[] | undefined;
  /** Things they're making that have no Project yet: ideas and shops, by name and line. */
  readonly making?: readonly MatchSource[] | undefined;
}

/** Where the person's own evidence and the open roles are read from. */
export interface OwnMatchReads {
  readonly builder: typeof getBuilder;
  readonly projects: typeof getBuilderProjects;
  readonly skills: (
    uid: string,
  ) => ReturnType<typeof skillsService.readOwnSkills>;
  readonly jobs: typeof getPublicJobs;
}

const OWN_READS: OwnMatchReads = {
  builder: getBuilder,
  projects: getBuilderProjects,
  skills: (uid) => skillsService.readOwnSkills(uid),
  jobs: getPublicJobs,
};

const INTERNSHIPS = 6;

function isInternship(job: PublishedJob): boolean {
  return (
    job.employmentType === "internship" ||
    job.opportunityKind === "internship" ||
    /\bintern(ship)?\b/i.test(job.title ?? "")
  );
}

/** A confirmed skill wins over the same skill read from a Background line. */
function mergeSkills(
  own: readonly ShownSkill[],
  background: readonly ShownSkill[],
): ShownSkill[] {
  const have = new Set(own.map((skill) => skill.skill));
  return [...own, ...background.filter((skill) => !have.has(skill.skill))];
}

/** An open role nothing of theirs shares words with yet: listed, never scored. */
function unmatched(job: PublishedJob): JobMatch {
  return {
    projectId: null,
    projectTitle: "",
    jobTitle: job.title ?? "Untitled opening",
    employer: employerName(job),
    location: publicLocationName(job),
    kind: formatJobValue(job.opportunityKind),
    path: jobPath(job),
    because: [],
  };
}

/** Every internship open now, the ones that share words with the person first. */
function internships(
  sources: readonly MatchSource[],
  jobs: readonly PublishedJob[],
): JobMatch[] {
  const open = jobs.filter(isInternship);
  const fitting = matchJobs(sources, open, INTERNSHIPS);
  const seen = new Set(fitting.map((match) => match.path));
  const others = open.map(unmatched).filter((match) => !seen.has(match.path));
  return [...fitting, ...others].slice(0, INTERNSHIPS);
}

/**
 * The open roles one person fits: by their own projects and Shown skills, the
 * same matching GET /api/builder/opportunities does, and, when they've said
 * them, by their past roles and their own lines. Someone who wants an
 * internship sees the internships open now even before anything fits.
 */
export async function readOwnMatches(
  uid: string,
  context: OwnMatchContext = {},
  reads: OwnMatchReads = OWN_READS,
): Promise<{ matches: JobMatch[]; skillMatches: SkillJobMatch[] }> {
  const [introduction, projects, skills] = await Promise.all([
    reads.builder(uid),
    reads.projects(uid),
    reads.skills(uid).catch(() => null),
  ]);
  const jobs = reads.jobs();
  const background = context.background;
  const fromWork = [
    ...builderMatchSources(introduction, projects, true),
    ...(context.making ?? []),
  ];
  const fromPast = background ? backgroundSources(background) : [];
  const shown = mergeSkills(
    skills?.shown ?? [],
    background ? backgroundSkills(background) : [],
  );
  const matches = [
    ...matchJobs(fromWork, jobs),
    ...matchJobs(fromPast, jobs, 8),
    ...(context.wants?.includes("internship")
      ? internships([...fromWork, ...fromPast], jobs)
      : []),
  ];
  const seen = new Set<string>();
  return {
    matches: matches.filter((match) =>
      seen.has(match.path) ? false : Boolean(seen.add(match.path)),
    ),
    skillMatches: matchShownSkills(shown, jobs, 8),
  };
}
