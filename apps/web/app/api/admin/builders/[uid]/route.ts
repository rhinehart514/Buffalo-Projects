import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  BuilderAccountLifecycleError,
  softDeleteBuilderAccount,
} from "@/services/builderAccountLifecycleService";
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
      {  error: "Unauthorized" },
      { status: request.headers.has("Authorization") ? 403 : 401 },
    );
  }

  const { uid } = await params;

  try {
    await softDeleteBuilderAccount(uid, admin.uid);

    return NextResponse.json({
      ok: true,
      data: { uid, status: "deleted" },
    });
  } catch (err) {
    if (err instanceof BuilderAccountLifecycleError) {
      const status = err.code === "BUILDER_NOT_FOUND" ? 404 : 409;
      return NextResponse.json({  error: err.message }, { status });
    }
    logger.error("Error soft-deleting builder:", err);
    return NextResponse.json(
      {  error: "Failed to delete builder" },
      { status: 500 },
    );
  }
}
