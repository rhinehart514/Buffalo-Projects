import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  listPendingComms,
  draftComm,
  type CommDraftInput,
} from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

/**
 * GET /api/organize/chapters/[chapterId]/cohorts/[cohortId]/comms
 *
 * List pending and approved comms in the queue.
 */
export async function GET(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const comms = await listPendingComms(cohortId, chapterId);
    return NextResponse.json({ comms });
  } catch (err) {
    logger.error("Failed to list comms", { cohortId, error: err });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to list comms" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/organize/chapters/[chapterId]/cohorts/[cohortId]/comms/draft
 *
 * Draft a new comm using the Operator Agent.
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as CommDraftInput;

  const validKinds = [
    "weekKickoff",
    "midWeekCheckin",
    "demoReminder",
    "postCohortThanks",
    "kudos",
  ];

  if (!body.kind || !validKinds.includes(body.kind)) {
    return NextResponse.json(
      { error: `kind must be one of: ${validKinds.join(", ")}` },
      { status: 400 },
    );
  }

  try {
    const result = await draftComm(cohortId, chapterId, decoded.uid, body);

    return NextResponse.json({
      comm: result.comm,
      cost: result.cost,
    });
  } catch (err) {
    logger.error("Comm draft failed", {
      cohortId,
      kind: body.kind,
      error: err,
    });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to draft comm" },
      { status: 500 },
    );
  }
}
