import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { skipComm } from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string; commId: string }>;
}

/**
 * POST /api/organize/chapters/[chapterId]/cohorts/[cohortId]/comms/[commId]/skip
 *
 * Skip a pending comm (reject without sending).
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId, commId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await skipComm(cohortId, commId, decoded.uid);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Comm skip failed", { cohortId, commId, error: err });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json({ error: "Failed to skip comm" }, { status: 500 });
  }
}
