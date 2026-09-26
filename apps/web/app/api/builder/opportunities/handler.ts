import { NextResponse } from "next/server";

import type { Opportunities } from "@/jobs/projectMatchContract";
import { matchJobs, type MatchSource } from "@/jobs/projectMatches";
import { getPublicJobs } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilderProjects } from "@/projects/repository";
import { getBuilder } from "@/services/domainService";
import type { BuilderReadModel, Project } from "@/types/domain";
import { logger } from "@/utils/logger";

const NO_STORE = { "Cache-Control": "no-store" };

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
  reportError: (cause: unknown) => void;
}

const liveDependencies: OpportunitiesDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  authenticate: (request) => verifyBuilderSubject(request, { requireBuilder: true }),
  readIntroduction: getBuilder,
  readProjects: getBuilderProjects,
  readJobs: getPublicJobs,
  reportError: (cause) => logger.error("Error matching opportunities:", cause),
};

function sourcesFor(
  introduction: IntroductionForMatching | null,
  projects: readonly ProjectForMatching[],
): MatchSource[] {
  const sources: MatchSource[] = projects.map((project) => ({
    projectId: project.id,
    title: project.title,
    text: [
      project.title,
      project.description,
      project.currentAsk,
      project.category,
      ...(project.primarySkills ?? []),
    ],
  }));
  if (introduction) {
    sources.push({
      projectId: null,
      title: "Your introduction",
      text: [introduction.oneLiner, ...introduction.tags],
    });
  }
  return sources;
}

/**
 * GET /api/builder/opportunities
 *
 * Auth: Bearer ID token. Reads the caller's own projects and introduction
 * against the published jobs. Private to the caller: nothing is stored, shared,
 * or applied for.
 */
export async function handleOpportunities(
  request: Request,
  dependencies: OpportunitiesDependencies = liveDependencies,
): Promise<Response> {
  const rateLimit = await dependencies.enforceRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const caller = await dependencies.authenticate(request);
  if (!caller) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const [introduction, projects] = await Promise.all([
      dependencies.readIntroduction(caller.uid),
      dependencies.readProjects(caller.uid),
    ]);
    const jobs = dependencies.readJobs();
    const body: Opportunities = {
      matches: matchJobs(sourcesFor(introduction, projects), jobs),
      openings: jobs.length,
    };
    return NextResponse.json(body, { headers: NO_STORE });
  } catch (cause) {
    dependencies.reportError(cause);
    return NextResponse.json(
      { error: "Could not read opportunities" },
      { status: 500, headers: NO_STORE },
    );
  }
}
