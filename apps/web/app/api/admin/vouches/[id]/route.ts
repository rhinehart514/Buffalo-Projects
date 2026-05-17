import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * PATCH /api/admin/vouches/[id]
 *
 * Toggle a vouch's `visible` flag. Body: { visible: boolean }
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  const { id } = await params;

  try {
    const body = (await request.json()) as { visible?: boolean };
    if (typeof body.visible !== "boolean") {
      return NextResponse.json(
        { ok: false, error: "Body must include { visible: boolean }" },
        { status: 400 },
      );
    }

    const ref = adminDb.collection("vouches").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json(
        { ok: false, error: "Vouch not found" },
        { status: 404 },
      );
    }

    await ref.update({
      visible: body.visible,
      visibilityUpdatedAt: FieldValue.serverTimestamp(),
      visibilityUpdatedBy: admin.uid,
    });

    return NextResponse.json({
      ok: true,
      data: { id, visible: body.visible },
    });
  } catch (err) {
    logger.error("Error updating vouch visibility:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update vouch" },
      { status: 500 },
    );
  }
}
