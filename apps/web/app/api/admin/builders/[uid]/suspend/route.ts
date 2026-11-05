import { z } from "zod";

import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import {
  BuilderAccountLifecycleError,
  reactivateBuilderAccount,
  suspendBuilderAccount,
} from "@/services/builderAccountLifecycleService";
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
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "credential-present") },
    );
  }

  const { uid } = await params;

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = z.object({ suspend: z.boolean() }).strict().safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      { error: "Body must include { suspend: boolean }" },
      { status: 400 },
    );
  }

  try {
    const nextStatus = parsed.data.suspend ? "suspended" : "active";
    if (parsed.data.suspend) {
      await suspendBuilderAccount(uid, admin.uid);
    } else {
      await reactivateBuilderAccount(uid);
    }

    return jsonResponse({
      ok: true,
      data: { uid, status: nextStatus },
    });
  } catch (err) {
    if (err instanceof BuilderAccountLifecycleError) {
      const status = err.code === "BUILDER_NOT_FOUND" ? 404 : 409;
      return jsonResponse({ error: err.message }, { status });
    }
    logger.error("Error suspending builder:", err);
    return jsonResponse(
      { error: "Failed to update builder status" },
      { status: 500 },
    );
  }
}
