import { NextResponse } from "next/server";

import type { MatchSource } from "@/jobs/projectMatches";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { matchBriefs, type PublishedBrief } from "@/organizations/briefMatches";
import { readPublishedBriefs } from "@/organizations/publicBriefs";
import { getBuilderProjects } from "@/projects/repository";
import { getBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

const NO_STORE = { "Cache-Control": "no-store" };
export interface BriefsDependencies {
  enforceRateLimit: typeof enforceApiRateLimit;
  authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readSources: (uid: string) => Promise<MatchSource[]>;
  readBriefs: () => Promise<PublishedBrief[]>;
  reportError: (cause: unknown) => void;
}
const liveDependencies: BriefsDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  authenticate: (request) =>
    verifyBuilderSubject(request, { requireBuilder: true }),
  readSources: async (uid) => {
    const [builder, projects] = await Promise.all([
      getBuilder(uid),
      getBuilderProjects(uid),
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
  readBriefs: readPublishedBriefs,
  reportError: (cause) => logger.error("Could not read project briefs", cause),
};

export async function handleBriefs(
  request: Request,
  dependencies: BriefsDependencies = liveDependencies,
): Promise<Response> {
  const limit = await dependencies.enforceRateLimit(request);
  if (!limit.allowed && limit.response) {
    return limit.response;
  }
  const caller = await dependencies.authenticate(request);
  if (!caller) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const [sources, briefs] = await Promise.all([
      dependencies.readSources(caller.uid),
      dependencies.readBriefs(),
    ]);
    return NextResponse.json(
      { matches: matchBriefs(sources, briefs) },
      { headers: NO_STORE },
    );
  } catch (cause) {
    dependencies.reportError(cause);
    return NextResponse.json(
      { error: "Could not read project briefs" },
      { status: 503, headers: NO_STORE },
    );
  }
}
