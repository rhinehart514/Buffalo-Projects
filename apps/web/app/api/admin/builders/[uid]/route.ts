import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { jsonResponse } from "@/lib/http/response";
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
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "credential-present") },
    );
  }

  const { uid } = await params;

  try {
    await softDeleteBuilderAccount(uid, admin.uid);

    return jsonResponse({
      ok: true,
      data: { uid, status: "deleted" },
    });
  } catch (err) {
    if (err instanceof BuilderAccountLifecycleError) {
      const status = err.code === "BUILDER_NOT_FOUND" ? 404 : 409;
      return jsonResponse({ error: err.message }, { status });
    }
    logger.error("Error soft-deleting builder:", err);
    return jsonResponse({ error: "Failed to delete builder" }, { status: 500 });
  }
}
