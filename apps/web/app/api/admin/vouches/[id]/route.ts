import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAdmin } from "@/lib/adminAuth";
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
    return NextResponse.json(
      {  error: "Unauthorized" },
      { status: request.headers.has("Authorization") ? 403 : 401 },
    );
  }

  const { id } = await params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({  error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = z.object({ visible: z.boolean() }).strict().safeParse(rawBody);
  if (!parsed.success) {
      return NextResponse.json(
        {  error: "Body must include { visible: boolean }" },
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
      return NextResponse.json(
        {  error: "Vouch not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      data: { id, visible: parsed.data.visible },
    });
  } catch (err) {
    logger.error("Error updating vouch visibility:", err);
    return NextResponse.json(
      {  error: "Failed to update vouch" },
      { status: 500 },
    );
  }
}
