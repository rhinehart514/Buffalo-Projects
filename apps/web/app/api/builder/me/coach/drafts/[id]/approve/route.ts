// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POST /api/builder/me/coach/drafts/[id]/approve
// Approve a coach draft and publish the associated milestone.
// Per spec §7.3: sets publishedAt, records outcome='published'.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { approveDraft } from "@/services/agents/coach";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: actionId } = await params;

  try {
    await approveDraft(decoded.uid, actionId);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("coach.draft.approve.error", {
      uid: decoded.uid,
      actionId,
      error: message,
    });

    if (message === "ACTION_NOT_FOUND") {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    if (message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "You can only approve your own drafts" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
