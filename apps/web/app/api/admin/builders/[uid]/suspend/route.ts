import { NextResponse } from "next/server";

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

    const nextStatus = body.suspend ? "suspended" : "active";
    if (body.suspend) {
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
      return NextResponse.json({ ok: false, error: err.message }, { status });
    }
    logger.error("Error suspending builder:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update builder status" },
      { status: 500 },
    );
  }
}
