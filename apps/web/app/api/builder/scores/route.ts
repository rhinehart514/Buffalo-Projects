import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilder,
  getBuilderByHandle,
  getVouchesForBuilder,
  updateBuilderScores,
} from "@/services/acceleratorService";
import { getMilestones } from "@/services/milestoneService";
import { computeProductJudgment } from "@/services/productJudgment";
import { getProjects } from "@/services/projectService";
import { computeScores } from "@/services/scoring";
import { getWorkEntries } from "@/services/workEntryService";
import type { CachedScores } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// GET /api/builder/scores            → own scores (auth required)
// GET /api/builder/scores?handle=xyz → public scores for a handle
export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const url = new URL(request.url);
  const handle = url.searchParams.get("handle");

  try {
    let builder;
    if (handle) {
      builder = await getBuilderByHandle(handle);
      if (!builder) {
        return NextResponse.json(
          { error: "Builder not found" },
          { status: 404 },
        );
      }
    } else {
      const decoded =
        (await verifyAuth(request)) ?? (await verifyApiKey(request));
      if (!decoded) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      builder = await getBuilder(decoded.uid);
      if (!builder) {
        return NextResponse.json(
          { error: "Builder profile not found" },
          { status: 404 },
        );
      }
    }

    const [projects, milestones, vouches, workEntries] = await Promise.all([
      getProjects(builder.uid),
      getMilestones(builder.uid),
      getVouchesForBuilder(builder.uid),
      getWorkEntries(builder.uid, { limit: 200 }),
    ]);

    const result = computeScores({
      builder,
      projects,
      milestones,
      vouches,
      workEntries,
    });

    const productJudgment = computeProductJudgment({
      builder,
      projects,
      milestones,
      vouches,
      workEntries,
    });

    const previousScores = builder.previousScores;
    const deltas: Partial<Record<keyof CachedScores, number>> = {};
    if (previousScores) {
      for (const key of Object.keys(result.scores) as (keyof CachedScores)[]) {
        deltas[key] = result.scores[key] - (previousScores[key] ?? 0);
      }
    }

    // Persist scores for authenticated user (own scores only)
    if (!handle) {
      try {
        await updateBuilderScores(builder.uid, result.scores);
      } catch (e) {
        logger.warn("Failed to persist scores:", e);
        // Non-fatal: return scores even if persistence fails
      }
    }

    return NextResponse.json({
      ...result,
      productJudgment,
      deltas: previousScores ? deltas : null,
      lastScoreAt: builder.lastScoreAt ?? null,
    });
  } catch (err) {
    logger.error("Error computing scores:", err);
    return NextResponse.json(
      { error: "Failed to compute scores" },
      { status: 500 },
    );
  }
}
