import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAdmin } from "@/lib/adminAuth";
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
    return NextResponse.json(
      {  error: "Unauthorized" },
      { status: request.headers.has("Authorization") ? 403 : 401 },
    );
  }

  const { uid } = await params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({  error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = z.object({ suspend: z.boolean() }).strict().safeParse(rawBody);
  if (!parsed.success) {
      return NextResponse.json(
        {  error: "Body must include { suspend: boolean }" },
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

    return NextResponse.json({
      ok: true,
      data: { uid, status: nextStatus },
    });
  } catch (err) {
    if (err instanceof BuilderAccountLifecycleError) {
      const status = err.code === "BUILDER_NOT_FOUND" ? 404 : 409;
      return NextResponse.json({  error: err.message }, { status });
    }
    logger.error("Error suspending builder:", err);
    return NextResponse.json(
      {  error: "Failed to update builder status" },
      { status: 500 },
    );
  }
}
