import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  listPendingDriftNudges,
  generateDriftNudges,
} from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

/**
 * GET /api/organize/chapters/[chapterId]/cohorts/[cohortId]/drift/nudges
 *
 * List pending drift nudges for organizer review.
 */
export async function GET(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const nudges = await listPendingDriftNudges(cohortId, chapterId);
    return NextResponse.json({ nudges });
  } catch (err) {
    logger.error("Failed to list drift nudges", { cohortId, error: err });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to list drift nudges" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/organize/chapters/[chapterId]/cohorts/[cohortId]/drift/nudges/generate
 *
 * Generate drift nudges for all yellow/red builders.
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const result = await generateDriftNudges(cohortId, chapterId, decoded.uid);

    return NextResponse.json({
      nudges: result.nudges,
      totalCost: result.totalCost,
    });
  } catch (err) {
    logger.error("Drift nudge generation failed", { cohortId, error: err });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to generate drift nudges" },
      { status: 500 },
    );
  }
}
