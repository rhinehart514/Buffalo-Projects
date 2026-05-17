// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POST /api/builder/me/coach/drafts/[id]/reject
// Reject a coach draft. Soft-deletes associated milestone.
// Per spec §7.3: records outcome='rejected', deletes draft milestone.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { rejectDraft } from "@/services/agents/coach";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

interface RejectRequest {
  reason?: "off-topic" | "wrong-tone" | "hallucinated" | "other";
  note?: string;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: actionId } = await params;

  let body: RejectRequest = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text) as RejectRequest;
    }
  } catch {
    // Empty body is fine
  }

  try {
    await rejectDraft(decoded.uid, actionId, body.reason);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("coach.draft.reject.error", {
      uid: decoded.uid,
      actionId,
      error: message,
    });

    if (message === "ACTION_NOT_FOUND") {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    if (message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "You can only reject your own drafts" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
