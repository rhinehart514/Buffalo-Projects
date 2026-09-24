import { NextResponse } from "next/server";

import { matchJobs, type MatchSource } from "@/jobs/projectMatches";
import { getPublicJobs } from "@/jobs/publicIndex";
import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilderProjects } from "@/projects/repository";
import { getBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/builder/opportunities
 *
 * Auth: Bearer ID token. Reads the caller's own projects and introduction
 * against the published jobs. Private to the caller: nothing is stored, shared,
 * or applied for.
 */
export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const [builder, projects] = await Promise.all([
      getBuilder(decoded.uid),
      getBuilderProjects(decoded.uid),
    ]);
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
    if (builder) {
      sources.push({
        projectId: null,
        title: "Your introduction",
        text: [builder.oneLiner, ...(builder.tags ?? [])],
      });
    }
    const jobs = getPublicJobs();
    return NextResponse.json(
      { matches: matchJobs(sources, jobs), openings: jobs.length },
      { headers: NO_STORE },
    );
  } catch (err) {
    logger.error("Error matching opportunities:", err);
    return NextResponse.json(
      { error: "Could not read opportunities" },
      { status: 500, headers: NO_STORE },
    );
  }
}
