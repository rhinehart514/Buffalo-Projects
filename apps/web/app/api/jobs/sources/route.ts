import { jsonResponse } from "@/lib/http/response";
import { logFeedRead } from "@/ops/mcpUsage";
import { publishedSourceScorecard } from "@/reports/sourceScorecardLive";

export const dynamic = "force-dynamic";

const CACHE_CONTROL = "public, max-age=300, s-maxage=3600, must-revalidate";

/**
 * GET /api/jobs/sources: the per-source quality scorecard for the published
 * jobs snapshot. No parameters; `sources` is ordered by posting count.
 */
export function GET(request: Request) {
  logFeedRead(request, "/api/jobs/sources");
  return jsonResponse(publishedSourceScorecard(), {
    headers: { "Cache-Control": CACHE_CONTROL },
  });
}
