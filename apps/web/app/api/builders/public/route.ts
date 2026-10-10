import { NextResponse } from "next/server";

import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { listPublicBuilders } from "@/services/domainService";
import { buildProofVisibilitySummary } from "@/services/proofVisibilityService";
import { getVouchesForBuilder } from "@/services/vouchService";
import {
  getWorkEntries,
  resolveVisibleProjectIds,
} from "@/services/workEntryService";
import { logger } from "@/utils/logger";

function publicProjectHref(
  handle: string,
  project: Awaited<ReturnType<typeof getBuilderProjects>>[number],
) {
  return `/b/${handle}/${project.slug || project.id}`;
}

function unavailableResponse() {
  return NextResponse.json(
    { error: "Public builder directory is temporarily unavailable" },
    {
      status: 503,
      headers: {
        "Cache-Control": "private, no-store",
        "Retry-After": "30",
      },
    },
  );
}

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    // The listing owns this rule too; repeating it here keeps an anonymous
    // directory read from ever widening if the storage query changes.
    const builders = (await listPublicBuilders()).filter(
      (builder) =>
        resolveBuilderPrivacy(builder.privacy) === "public" &&
        builder.showInDirectory !== false,
    );
    const summaries = await Promise.all(
      builders.slice(0, 24).map(async (builder) => {
        const [projects, workEntries, vouches] = await Promise.all([
          getBuilderProjects(builder.uid),
          getWorkEntries(builder.uid, { publicOnly: true, limit: 20 }),
          getVouchesForBuilder(builder.uid),
        ]);
        // The /builders/public list is an anonymous reader with no share
        // token, so visibility resolves through the single chokepoint with
        // `token` omitted. Both the displayed project list and the proof
        // summary below read this one set — neither re-derives the rule.
        const visibleProjectIds = new Set(
          [...resolveVisibleProjectIds(builder.uid, projects)].filter((id) => {
            const project = projects.find((candidate) => candidate.id === id);
            return project
              ? isProjectVisibleOnBuilderPage(project, builder.uid)
              : false;
          }),
        );
        const publicProjects = projects
          .filter((project) => visibleProjectIds.has(project.id))
          .slice(0, 3)
          .map((project) => ({
            id: project.id,
            slug: project.slug ?? null,
            title: project.title,
            href: publicProjectHref(builder.handle, project),
          }));

        return [
          builder.uid,
          {
            proofVisibility: buildProofVisibilitySummary({
              builder,
              projects,
              workEntries,
              vouches,
              visibleProjectIds,
            }),
            projects: publicProjects,
          },
        ] as const;
      }),
    );
    const summaryByUid = new Map(summaries);
    const publicBuilders = builders
      .map((b) => ({
        handle: b.handle,
        name: b.name,
        oneLiner: b.oneLiner ?? null,
        track: b.track,
        tags: b.tags,
        avatarUrl: b.avatarUrl ?? null,
        mode: b.mode,
        projects: summaryByUid.get(b.uid)?.projects ?? [],
        proofVisibility: summaryByUid.get(b.uid)?.proofVisibility ?? null,
      }))
      .filter((builder) => builder.projects.length > 0);

    return NextResponse.json({
      builders: publicBuilders,
      count: publicBuilders.length,
    });
  } catch (err) {
    logger.error("Error fetching public builders:", err);
    return unavailableResponse();
  }
}
