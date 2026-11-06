import { getBuilder } from "@/builders/service";
import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import type { Opportunities } from "@/jobs/projectMatchContract";
import { matchJobs } from "@/jobs/projectMatches";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";
import { matchShownSkills, reachableSkills } from "@/jobs/skillMatches";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { builderMatchSources } from "@/projects/matchingEvidence";
import { getBuilderProjects } from "@/projects/repository";
import { projectListedSkills, type OwnSkillsView } from "@/projects/skills";
import { skillsService } from "@/projects/skills/server";
import { logger } from "@/utils/logger";

const NO_STORE = { "Cache-Control": CACHE_CONTROL.noStore };

export type ProjectForMatching = Pick<
  Project,
  "id" | "title" | "description" | "currentAsk" | "category" | "primarySkills"
>;
export type IntroductionForMatching = Pick<
  BuilderReadModel,
  "oneLiner" | "tags"
>;

export interface OpportunitiesDependencies {
  enforceRateLimit: (
    request: Request,
  ) => Promise<{ allowed: boolean; response?: Response }>;
  authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readIntroduction: (uid: string) => Promise<IntroductionForMatching | null>;
  readProjects: (uid: string) => Promise<readonly ProjectForMatching[]>;
  readJobs: () => readonly PublishedJob[];
  /** The caller's own Skills; matching reads only confirmed Shown skills. */
  readSkills: (uid: string) => Promise<OwnSkillsView>;
  reportError: (cause: unknown) => void;
}

const liveDependencies: OpportunitiesDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  authenticate: (request) =>
    verifyBuilderSubject(request, { requireBuilder: true }),
  readIntroduction: getBuilder,
  readProjects: getBuilderProjects,
  readJobs: getPublicJobs,
  readSkills: (uid) => skillsService.readOwnSkills(uid),
  reportError: (cause) => logger.error("Error matching opportunities:", cause),
};

function projectListedByTag(
  projects: readonly ProjectForMatching[],
): Map<string, { id: string; title: string }> {
  const listed = new Map<string, { id: string; title: string }>();
  for (const project of projects) {
    for (const tag of projectListedSkills(project)) {
      if (!listed.has(tag)) {
        listed.set(tag, { id: project.id, title: project.title });
      }
    }
  }
  return listed;
}

/**
 * GET /api/builder/opportunities
 *
 * Auth: Bearer ID token. Reads the caller's own projects, introduction and
 * Shown skills against the published jobs. Skill matches carry both quotes
 * (the posting's and the caller's own line) and name required credentials
 * plainly. Private to the caller: nothing is shared or applied for.
 */
export async function handleOpportunities(
  request: Request,
  dependencies: OpportunitiesDependencies = liveDependencies,
): Promise<Response> {
  const rateLimit = await dependencies.enforceRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const caller = await dependencies.authenticate(request);
  if (!caller) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const [introduction, projects, skills] = await Promise.all([
      dependencies.readIntroduction(caller.uid),
      dependencies.readProjects(caller.uid),
      dependencies.readSkills(caller.uid).catch((cause) => {
        dependencies.reportError(cause);
        return null;
      }),
    ]);
    const jobs = dependencies.readJobs();
    const body: Opportunities = {
      matches: matchJobs(
        builderMatchSources(introduction, projects, true),
        jobs,
      ),
      openings: jobs.length,
      skillMatches: matchShownSkills(skills?.shown ?? [], jobs),
      reachable: reachableSkills({
        shown: (skills?.shown ?? []).map((skill) => skill.skill),
        suggested: (skills?.suggested ?? []).map((skill) => skill.skill),
        projectListed: projectListedByTag(projects),
        jobs,
      }),
      shownSkills: skills?.shown.length ?? 0,
    };
    if (new URL(request.url).searchParams.get("includeSkills") === "1") {
      body.skills = skills;
    }
    return jsonResponse(body, { headers: NO_STORE });
  } catch (cause) {
    dependencies.reportError(cause);
    return jsonResponse(
      { error: "Could not read opportunities" },
      { status: 500, headers: NO_STORE },
    );
  }
}
