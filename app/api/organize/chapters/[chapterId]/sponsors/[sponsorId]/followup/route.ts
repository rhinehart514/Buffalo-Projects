import { NextResponse } from "next/server";

import { requireRole } from "@/lib/roleAuth";
import {
  draftSponsorFollowup,
  type FollowupIntent,
} from "@/services/agents/operatorAgent";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ chapterId: string; sponsorId: string }>;
}

const VALID_INTENTS: FollowupIntent[] = [
  "reminder",
  "meeting-scheduling",
  "close-asking",
  "thank-you",
];

/**
 * POST /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/followup
 *
 * Generate AI-drafted sponsor follow-up email.
 * Per docs/specs/backend/08-operator-agent.md
 */
export async function POST(request: Request, { params }: Params) {
  const { chapterId, sponsorId } = await params;
  const decoded = await requireRole(request, "organizer", { chapterId });
  if (!decoded) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    intent?: FollowupIntent;
  };

  if (!body.intent || !VALID_INTENTS.includes(body.intent)) {
    return NextResponse.json(
      {
        error: `intent must be one of: ${VALID_INTENTS.join(", ")}`,
      },
      { status: 400 },
    );
  }

  try {
    const result = await draftSponsorFollowup(
      sponsorId,
      chapterId,
      decoded.uid,
      body.intent,
    );

    return NextResponse.json({
      draft: result.draft,
      agentActionId: result.agentActionId,
      cost: result.cost,
    });
  } catch (err) {
    logger.error("Sponsor followup draft failed", { sponsorId, error: err });

    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to generate sponsor followup" },
      { status: 500 },
    );
  }
}
