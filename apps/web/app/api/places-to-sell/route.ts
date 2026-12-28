import { openKernel } from "@/capabilities/all";
import { getCapability } from "@/capabilities/http";
import { logFeedRead } from "@/ops/mcpUsage";
import { findPlacesToSell } from "@/selling/capability";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/places-to-sell: the find_places_to_sell tool over HTTP, same filters and output. */
export async function GET(request: Request) {
  logFeedRead(request, "/api/places-to-sell");
  return getCapability(openKernel(), findPlacesToSell.name, request, {
    q: "query",
  });
}
