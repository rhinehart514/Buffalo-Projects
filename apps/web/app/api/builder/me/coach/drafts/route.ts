// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GET /api/builder/me/coach/drafts
// List pending and recent coach drafts.
// Per spec §7.3: returns pending drafts + recent pitches/scripts.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { listPendingDrafts } from "@/services/agents/coach";
import { logger } from "@/utils/logger";

function isMissingFirestoreIndex(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return (
    message.includes("FAILED_PRECONDITION") &&
    message.toLowerCase().includes("index")
  );
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const drafts = await listPendingDrafts(decoded.uid);

    return NextResponse.json({
      drafts: drafts.map((d) => ({
        actionId: d.actionId,
        type: d.type,
        output: d.output,
        milestoneDraftId: d.milestoneDraftId,
        hallucinationFlag: d.hallucinationFlag,
        status: d.status,
        createdAt: d.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    if (isMissingFirestoreIndex(err)) {
      logger.warn("coach.drafts.index_missing", {
        uid: decoded.uid,
      });
      return NextResponse.json({ drafts: [] });
    }

    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("coach.drafts.list.error", {
      uid: decoded.uid,
      error: message,
    });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
