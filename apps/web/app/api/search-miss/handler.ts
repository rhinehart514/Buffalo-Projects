import { FinishedSearchSchema } from "@/demand/lookedFor";
import type { CountSearches } from "@/demand/lookedForStore";
import { DEMAND_BUDGET_MS } from "@/demand/record";
import { isLikelyBotRequest } from "@/lib/botTraffic";
import { within } from "@/lib/within";
import { checkRateLimit, ipIdentifier } from "@/services/http/rateLimit";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

const empty = (status: number) =>
  new Response(null, { status, headers: NO_STORE });

/**
 * POST /api/search-miss: one search finished on Jobs, Events, Funding or
 * Organizations, sent by `navigator.sendBeacon` as listed ids and an outcome,
 * never words. Added to a daily total; the address is only rate limited.
 */
export function createSearchMissHandler(countSearches: CountSearches) {
  return async function handleSearchMiss(request: Request) {
    let body: unknown;
    try {
      body = JSON.parse(await request.text());
    } catch {
      return empty(400);
    }
    const search = FinishedSearchSchema.safeParse(body);
    if (!search.success) {
      return empty(400);
    }
    if (isLikelyBotRequest(request.headers)) {
      return empty(204);
    }
    const limit = await checkRateLimit(
      "api.search-miss-public",
      ipIdentifier(request),
    );
    if (limit.allowed) {
      await within(
        countSearches(request, "site", [search.data]),
        DEMAND_BUDGET_MS,
      );
    }
    return empty(204);
  };
}
