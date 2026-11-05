import { z } from "zod";

import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import { setVouchVisibility } from "@/services/vouchService";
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
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "credential-present") },
    );
  }

  const { id } = await params;

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request);
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = z.object({ visible: z.boolean() }).strict().safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      { error: "Body must include { visible: boolean }" },
      { status: 400 },
    );
  }

  try {
    const updated = await setVouchVisibility({
      id,
      visible: parsed.data.visible,
      moderatorId: admin.uid,
    });
    if (!updated) {
      return jsonResponse({ error: "Vouch not found" }, { status: 404 });
    }

    return jsonResponse({
      ok: true,
      data: { id, visible: parsed.data.visible },
    });
  } catch (err) {
    logger.error("Error updating vouch visibility:", err);
    return jsonResponse({ error: "Failed to update vouch" }, { status: 500 });
  }
}
