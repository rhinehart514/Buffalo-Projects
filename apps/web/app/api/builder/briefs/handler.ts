import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import type { MatchSource } from "@/jobs/projectMatches";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { matchBriefs, type PublishedBrief } from "@/organizations/briefMatches";
import { readPublishedBriefs } from "@/organizations/publicBriefs";
import { getBuilderProjects } from "@/projects/repository";
import type { ShownSkill } from "@/projects/skills";
import { skillsService } from "@/projects/skills/server";
import { getBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

const NO_STORE = { "Cache-Control": CACHE_CONTROL.noStore };
export interface BriefsDependencies {
  enforceRateLimit: typeof enforceApiRateLimit;
  authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readSources: (uid: string) => Promise<MatchSource[]>;
  readBriefs: () => Promise<PublishedBrief[]>;
  readSkills: (uid: string) => Promise<readonly ShownSkill[]>;
  reportError: (cause: unknown) => void;
}
/** The I/O primitives the live route composes; tests pass faithful fakes. */
export interface BriefsSources {
  verifyBuilder: typeof verifyBuilderSubject;
  getBuilder: (
    uid: string,
  ) => Promise<Pick<BuilderReadModel, "oneLiner" | "tags"> | null>;
  getBuilderProjects: (
    uid: string,
  ) => Promise<
    readonly Pick<
      Project,
      "id" | "title" | "description" | "currentAsk" | "primarySkills"
    >[]
  >;
  readBriefs: () => Promise<PublishedBrief[]>;
  readOwnSkills: (uid: string) => Promise<{ shown: readonly ShownSkill[] }>;
  logError: (message: string, cause: unknown) => void;
}

/** Match text comes from the caller's own Projects and their introduction. */
export function createBriefsDependencies(
  sources: BriefsSources,
): BriefsDependencies {
  return {
    enforceRateLimit: enforceApiRateLimit,
    authenticate: (request) =>
      sources.verifyBuilder(request, { requireBuilder: true }),
    readSources: async (uid) => {
      const [builder, projects] = await Promise.all([
        sources.getBuilder(uid),
        sources.getBuilderProjects(uid),
      ]);
      return [
        ...projects.map((project) => ({
          projectId: project.id,
          title: project.title,
          text: [
            project.title,
            project.description,
            project.currentAsk,
            ...(project.primarySkills ?? []),
          ],
        })),
        ...(builder
          ? [
              {
                projectId: null,
                title: "Your introduction",
                text: [builder.oneLiner, ...builder.tags],
              },
            ]
          : []),
      ];
    },
    readBriefs: sources.readBriefs,
    readSkills: async (uid) => (await sources.readOwnSkills(uid)).shown,
    reportError: (cause) =>
      sources.logError("Could not read project briefs", cause),
  };
}

const liveDependencies = createBriefsDependencies({
  verifyBuilder: verifyBuilderSubject,
  getBuilder,
  getBuilderProjects,
  readBriefs: readPublishedBriefs,
  readOwnSkills: skillsService.readOwnSkills,
  logError: logger.error,
});

export async function handleBriefs(
  request: Request,
  dependencies: BriefsDependencies = liveDependencies,
): Promise<Response> {
  const limit = await dependencies.enforceRateLimit(request);
  const rejected = rateLimitResponse(limit);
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
    const [sources, briefs, shown] = await Promise.all([
      dependencies.readSources(caller.uid),
      dependencies.readBriefs(),
      dependencies.readSkills(caller.uid).catch((cause) => {
        dependencies.reportError(cause);
        return [];
      }),
    ]);
    return jsonResponse(
      { matches: matchBriefs(sources, briefs, Date.now(), 4, shown) },
      { headers: NO_STORE },
    );
  } catch (cause) {
    dependencies.reportError(cause);
    return jsonResponse(
      { error: "Could not read project briefs" },
      { status: 503, headers: NO_STORE },
    );
  }
}
