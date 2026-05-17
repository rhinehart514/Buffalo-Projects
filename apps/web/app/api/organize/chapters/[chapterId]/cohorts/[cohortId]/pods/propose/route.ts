import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  proposePodAssignment,
  type PodProposalConstraints,
} from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; cohortId: string }>;
}

/**
 * POST /api/organize/chapters/[chapterId]/cohorts/[cohortId]/pods/propose
 *
 * Generate AI pod assignment proposal for organizer review.
 * Per docs/specs/backend/08-operator-agent.md
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, cohortId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    constraints?: PodProposalConstraints;
  };

  try {
    const result = await proposePodAssignment(
      cohortId,
      chapterId,
      decoded.uid,
      body.constraints,
    );

    return NextResponse.json({
      proposal: result.proposal,
      agentActionId: result.agentActionId,
      cost: result.cost,
    });
  } catch (err) {
    logger.error("Pod proposal generation failed", { cohortId, error: err });

    if (err instanceof Error) {
      if (err.message.includes("not found")) {
        return NextResponse.json({ error: err.message }, { status: 404 });
      }
      if (err.message.includes("No builders")) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
    }

    return NextResponse.json(
      { error: "Failed to generate pod proposal" },
      { status: 500 },
    );
  }
}
