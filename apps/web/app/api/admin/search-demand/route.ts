import { NextResponse } from "next/server";

import { DEMAND_REPORT_PATH } from "@/demand/aggregate";
import { DemandReportSchema } from "@/demand/contracts";
import { verifyAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const headers = { "Cache-Control": "private, no-store" };

/**
 * GET /api/admin/search-demand
 *
 * The latest daily demand report written by `pnpm data:demand`: typed
 * intents and zero/low-result gaps. `data` is null before the first run.
 */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers },
    );
  }
  try {
    const snapshot = await adminDb.doc(DEMAND_REPORT_PATH).get();
    const parsed = DemandReportSchema.safeParse(snapshot.data());
    return NextResponse.json(
      { ok: true, data: parsed.success ? parsed.data : null },
      { headers },
    );
  } catch (error) {
    logger.error("Failed to read the search demand report", error);
    return NextResponse.json(
      { ok: false, error: "Could not read the demand report" },
      { status: 500, headers },
    );
  }
}
