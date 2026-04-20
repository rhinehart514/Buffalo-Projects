import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import { approveAndSendComm } from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string; commId: string }>;
}

/**
 * POST /api/organize/chapters/[chapterId]/cohorts/[cohortId]/comms/[commId]/send
 *
 * Approve and send a pending comm.
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId, commId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await approveAndSendComm(cohortId, commId, decoded.uid);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error("Comm send failed", { cohortId, commId, error: err });

    if (err instanceof Error) {
      if (err.message.includes("not found")) {
        return NextResponse.json({ error: err.message }, { status: 404 });
      }
      if (err.message.includes("not pending")) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
    }

    return NextResponse.json({ error: "Failed to send comm" }, { status: 500 });
  }
}
