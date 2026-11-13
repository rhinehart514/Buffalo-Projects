import "server-only";

import type { JobMatch, SkillJobMatch } from "./projectMatchContract";
import { matchJobs } from "./projectMatches";
import { getPublicJobs } from "./read";
import { matchShownSkills } from "./skillMatches";

import { getBuilder } from "@/builders/service";
import { builderMatchSources } from "@/projects/matchingEvidence";
import { getBuilderProjects } from "@/projects/repository";
import { skillsService } from "@/projects/skills/server";

/**
 * The open roles one person's own projects and Shown skills fit, the same
 * matching GET /api/builder/opportunities does. A person with no readable
 * skills still gets project matches.
 */
export async function readOwnMatches(
  uid: string,
): Promise<{ matches: JobMatch[]; skillMatches: SkillJobMatch[] }> {
  const [introduction, projects, skills] = await Promise.all([
    getBuilder(uid),
    getBuilderProjects(uid),
    skillsService.readOwnSkills(uid).catch(() => null),
  ]);
  const jobs = getPublicJobs();
  return {
    matches: matchJobs(builderMatchSources(introduction, projects, true), jobs),
    skillMatches: matchShownSkills(skills?.shown ?? [], jobs),
  };
}
