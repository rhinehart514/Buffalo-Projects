import { listCohortInterests } from "@/incubator/interest";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { jsonResponse } from "@/lib/http/response";
import { verifyAdmin } from "@/services/http/adminAuth";
import { logger } from "@/utils/logger";

/** GET /api/admin/cohort/interests — admin-only pre-date interest intake. */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "credential-present") },
    );
  }

  try {
    const { interests } = await listCohortInterests({ limit: 100 });
    return jsonResponse({ ok: true, data: interests });
  } catch (error) {
    logger.error("List cohort interests failed", error);
    return jsonResponse(
      { error: "Failed to load cohort interest" },
      { status: 500 },
    );
  }
}
