// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POST /api/builder/me/coach/drafts/[id]/edit
// Edit a coach draft before approving. Records editDiffPct.
// Per spec §7.3: computes edit diff, updates milestone, publishes.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { editAndApproveDraft } from "@/services/agents/coach";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

interface EditRequest {
  shipped?: string;
  learned?: string;
  next?: string;
  content?: string; // For pitch/demo script
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: actionId } = await params;

  let body: EditRequest;
  try {
    body = (await request.json()) as EditRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Require at least one edit
  if (!body.shipped && !body.learned && !body.next && !body.content) {
    return NextResponse.json(
      {
        error:
          "At least one field (shipped, learned, next, or content) is required",
      },
      { status: 400 },
    );
  }

  try {
    await editAndApproveDraft(decoded.uid, actionId, body);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("coach.draft.edit.error", {
      uid: decoded.uid,
      actionId,
      error: message,
    });

    if (message === "ACTION_NOT_FOUND") {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    if (message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "You can only edit your own drafts" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
