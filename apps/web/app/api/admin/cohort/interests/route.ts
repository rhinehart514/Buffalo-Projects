import { NextResponse } from "next/server";

import { listCohortInterests } from "@/incubator/interest";
import { verifyAdmin } from "@/lib/adminAuth";
import { logger } from "@/utils/logger";

/** GET /api/admin/cohort/interests — admin-only pre-date interest intake. */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      {  error: "Unauthorized" },
      { status: request.headers.has("Authorization") ? 403 : 401 },
    );
  }

  try {
    const { interests } = await listCohortInterests({ limit: 100 });
    return NextResponse.json({ ok: true, data: interests });
  } catch (error) {
    logger.error("List cohort interests failed", error);
    return NextResponse.json(
      {  error: "Failed to load cohort interest" },
      { status: 500 },
    );
  }
}
