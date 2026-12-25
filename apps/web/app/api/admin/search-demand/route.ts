import { DEMAND_REPORT_PATH } from "@/demand/aggregate";
import { DemandReportSchema } from "@/demand/contracts";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";
import { verifyAdmin } from "@/services/http/adminAuth";
import { logger } from "@/utils/logger";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };

/**
 * GET /api/admin/search-demand
 *
 * The latest daily demand report written by `pnpm data:demand`: typed
 * intents and zero/low-result gaps. `data` is null before the first run.
 */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "unauthorized"), headers },
    );
  }
  try {
    const snapshot = await adminDb.doc(DEMAND_REPORT_PATH).get();
    const parsed = DemandReportSchema.safeParse(snapshot.data());
    return jsonResponse(
      { ok: true, data: parsed.success ? parsed.data : null },
      { headers },
    );
  } catch (error) {
    logger.error("Failed to read the search demand report", error);
    return jsonResponse(
      { ok: false, error: "Could not read the demand report" },
      { status: 500, headers },
    );
  }
}
