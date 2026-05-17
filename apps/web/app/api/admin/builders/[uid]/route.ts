import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * DELETE /api/admin/builders/[uid]
 *
 * Soft-delete a builder. Sets status="deleted" and deletedAt; keeps the
 * document for audit trail. Use a separate hard-delete tool offline.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ uid: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  const { uid } = await params;

  try {
    const builder = await getBuilder(uid);
    if (!builder) {
      return NextResponse.json(
        { ok: false, error: "Builder not found" },
        { status: 404 },
      );
    }

    // Use raw adminDb for admin-only status values not in Builder type
    await adminDb.collection("builders").doc(uid).update({
      status: "deleted",
      deletedAt: FieldValue.serverTimestamp(),
      deletedBy: admin.uid,
    });

    return NextResponse.json({
      ok: true,
      data: { uid, status: "deleted" },
    });
  } catch (err) {
    logger.error("Error soft-deleting builder:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to delete builder" },
      { status: 500 },
    );
  }
}
