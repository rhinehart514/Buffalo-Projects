import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { skipDriftNudge } from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string; nudgeId: string }>;
}

/**
 * POST /api/organize/chapters/[chapterId]/cohorts/[cohortId]/drift/nudges/[nudgeId]/skip
 *
 * Skip a drift nudge.
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId, nudgeId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await skipDriftNudge(cohortId, nudgeId, decoded.uid);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Drift nudge skip failed", { cohortId, nudgeId, error: err });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to skip drift nudge" },
      { status: 500 },
    );
  }
}
