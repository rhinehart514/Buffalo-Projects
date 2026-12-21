import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { askEmployers } from "@/organizations/monthlyQuestion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 240;

/**
 * GET /api/cron/employer-questions: ask each employer, at most once a month,
 * which of its jobs are still open.
 *
 * Runs daily and asks nobody unless EMPLOYER_MONTHLY_EMAILS=1, which is the
 * maintainer's call.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  await ensureOrganizationRecord();
  // Counts by outcome only: who was asked stays out of the cron log.
  return buildJson({ outcomes: await askEmployers() });
}
