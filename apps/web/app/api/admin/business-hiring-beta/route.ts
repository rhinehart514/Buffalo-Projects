import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { listBusinessHiringBetaInterests } from "@/services/businessHiringBetaService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  try {
    const interests = await listBusinessHiringBetaInterests();
    return NextResponse.json({ ok: true, data: interests });
  } catch (error) {
    logger.error("List business hiring beta interests failed", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load business hiring beta interests" },
      { status: 500 },
    );
  }
}
