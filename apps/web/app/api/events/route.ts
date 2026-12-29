import { openKernel } from "@/capabilities/all";
import { getCapability } from "@/capabilities/http";
import { events } from "@/events/capability";
import { CACHE_CONTROL as HTTP_CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logFeedRead } from "@/ops/mcpUsage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/events: search_events over HTTP, same filters and output. */
export async function GET(request: Request) {
  logFeedRead(request, "/api/events");
  try {
    return await getCapability(openKernel(), events.search.name, request, {
      q: "query",
    });
  } catch {
    return jsonResponse(
      { error: "Events are temporarily unavailable" },
      {
        status: 503,
        headers: { "Cache-Control": HTTP_CACHE_CONTROL.noStore },
      },
    );
  }
}
