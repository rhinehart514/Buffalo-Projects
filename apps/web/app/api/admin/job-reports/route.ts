import { summarizeJobReports } from "@/jobs/reports/aggregate";
import { jobReportStore } from "@/jobs/reports/firestore";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };
const DEFAULT_DAYS = 7;
const MAX_DAYS = 90;

function windowDays(request: Request): number {
  const raw = Number.parseInt(
    new URL(request.url).searchParams.get("days") ?? "",
    10,
  );
  return Number.isFinite(raw) && raw > 0
    ? Math.min(raw, MAX_DAYS)
    : DEFAULT_DAYS;
}

/**
 * GET /api/admin/job-reports?days=7
 *
 * "Something wrong?" reports from job pages: recent reports plus counts by
 * employer, source and reason for the weekly review.
 */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "unauthorized"), headers },
    );
  }
  const days = windowDays(request);
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  try {
    const { reports, truncated } = await jobReportStore.listSince(since);
    return jsonResponse(
      {
        ok: true,
        data: summarizeJobReports(reports, { since, days, truncated }),
      },
      { headers },
    );
  } catch (error) {
    logger.error("Failed to read job reports", error);
    return jsonResponse(
      { ok: false, error: "Could not read job reports" },
      { status: 500, headers },
    );
  }
}
