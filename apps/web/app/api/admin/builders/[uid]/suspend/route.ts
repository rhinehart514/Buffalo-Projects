import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * POST /api/admin/builders/[uid]/suspend
 *
 * Toggle a builder's account status between "suspended" and "active".
 * Body: { suspend: boolean }
 */
export async function POST(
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
    const body = (await request.json()) as { suspend?: boolean };
    if (typeof body.suspend !== "boolean") {
      return NextResponse.json(
        { ok: false, error: "Body must include { suspend: boolean }" },
        { status: 400 },
      );
    }

    const builder = await getBuilder(uid);
    if (!builder) {
      return NextResponse.json(
        { ok: false, error: "Builder not found" },
        { status: 404 },
      );
    }

    const nextStatus = body.suspend ? "suspended" : "active";
    // Use raw adminDb for admin-only status values not in Builder type
    await adminDb
      .collection("builders")
      .doc(uid)
      .update({
        status: nextStatus,
        suspendedAt: body.suspend ? FieldValue.serverTimestamp() : null,
        suspendedBy: body.suspend ? admin.uid : null,
      });

    return NextResponse.json({
      ok: true,
      data: { uid, status: nextStatus },
    });
  } catch (err) {
    logger.error("Error suspending builder:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update builder status" },
      { status: 500 },
    );
  }
}
