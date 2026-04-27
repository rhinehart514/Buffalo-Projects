import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/opportunities/[id]/save
 * Toggle save state for the current user against an opportunity.
 * Body: { saved: boolean }
 * Writes builders/{uid}/savedOpportunities/{opportunityId}.
 */
export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  const { id } = await params;
  if (!id || typeof id !== "string") {
    return NextResponse.json(
      { error: "opportunityId is required" },
      { status: 400 },
    );
  }

  let saved: boolean;
  try {
    const body = (await request.json()) as { saved?: boolean };
    if (typeof body.saved !== "boolean") {
      return NextResponse.json(
        { error: "saved (boolean) is required" },
        { status: 400 },
      );
    }
    saved = body.saved;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const ref = adminDb
      .collection("builders")
      .doc(decoded.uid)
      .collection("savedOpportunities")
      .doc(id);

    if (saved) {
      await ref.set({
        opportunityId: id,
        savedAt: FieldValue.serverTimestamp(),
      });
    } else {
      await ref.delete();
    }

    return NextResponse.json({ ok: true, saved });
  } catch (err) {
    logger.error("Error toggling saved opportunity:", err);
    return NextResponse.json(
      { error: "Failed to toggle saved opportunity" },
      { status: 500 },
    );
  }
}
