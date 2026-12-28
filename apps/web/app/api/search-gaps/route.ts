import { openKernel } from "@/capabilities/all";
import { listSearchGaps } from "@/demand/capability";
import { searchGapsOpen } from "@/demand/publicGaps";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": CACHE_CONTROL.noStore };

/**
 * GET /api/search-gaps: topics searched for here that found little or
 * nothing, from the latest daily report. The same read as list_search_gaps on
 * /mcp. 404 until SEARCH_GAPS_OPEN is on.
 */
export async function GET() {
  if (!searchGapsOpen()) {
    return jsonResponse({ error: "Not found" }, { status: 404, headers });
  }
  try {
    const { output } = await openKernel().call(listSearchGaps, {});
    return jsonResponse(output, { headers });
  } catch (error) {
    logger.error("Failed to read the public search gaps", error);
    return jsonResponse(
      { error: "Could not read the search gaps. Try again later." },
      { status: 503, headers },
    );
  }
}
