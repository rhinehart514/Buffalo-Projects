import { countSearches, type CountSearches } from "@/demand/lookedForStore";
import {
  DEMAND_BUDGET_MS,
  recordSearchDemand,
  type RecordSearchDemand,
} from "@/demand/record";
import {
  countRecords,
  finishedPublicSearch,
  observePublicMapSearch,
} from "@/demand/searchObservation";
import { isLikelyBotRequest } from "@/lib/botTraffic";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { jsonResponse } from "@/lib/http/response";
import { within } from "@/lib/within";
import type { PublicSearchJev } from "@/search/publicSearchJev";
import { PublicSearchRequestSchema } from "@/search/searchContract";
import { searchPublicMapInTime } from "@/search/timedSearch";
import type { PublicMapItem } from "@/search/types";

const MAX_BODY_BYTES = 4_096;

interface SearchRateLimitResult {
  allowed: boolean;
  limit?: number;
  remaining?: number;
  reset?: number;
  response?: Response;
}

interface PublicMapSearchDependencies {
  enforceRateLimit: (request: Request) => Promise<SearchRateLimitResult>;
  getItems: () => readonly PublicMapItem[] | Promise<readonly PublicMapItem[]>;
  /** Jev access charged to the requesting visitor's daily budget. */
  jev: (request: Request) => PublicSearchJev;
  record?: RecordSearchDemand;
  count?: CountSearches;
  /** The moment asked; tests pin it. */
  now?: () => Date;
}

export function createPublicMapSearchHandler({
  enforceRateLimit,
  getItems,
  jev,
  record = recordSearchDemand,
  count = countSearches,
  now = () => new Date(),
}: PublicMapSearchDependencies) {
  return async function handlePublicMapSearch(request: Request) {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return jsonResponse(
        { error: "Search request is too large" },
        { status: 413 },
      );
    }

    const rateLimit = await enforceRateLimit(request);
    const rejected = rateLimitResponse(rateLimit);
    if (rejected) {
      return rejected;
    }

    let rawBody: unknown;
    try {
      rawBody = await readJsonBody(request);
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, { status: 400 });
    }
    const parsed = PublicSearchRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonResponse({ error: "Invalid search request" }, { status: 400 });
    }
    const items = await getItems();
    const response = await searchPublicMapInTime(
      parsed.data,
      items,
      jev(request),
      now(),
    );
    // An answer to our question, or a filter taken off, is the same search.
    const followUp =
      parsed.data.removed.length > 0 ||
      Object.keys(parsed.data.clarified).length > 0;
    await Promise.all([
      within(
        record(request, observePublicMapSearch(response, items)),
        DEMAND_BUDGET_MS,
      ),
      followUp || isLikelyBotRequest(request.headers)
        ? undefined
        : within(
            count(request, "site", [
              finishedPublicSearch({
                ...response,
                results: countRecords(response.results),
              }),
            ]),
            DEMAND_BUDGET_MS,
          ),
    ]);
    const headers = new Headers({
      "Cache-Control": CACHE_CONTROL.privateNoStore,
      "X-Content-Type-Options": "nosniff",
    });
    if (rateLimit.limit !== undefined) {
      headers.set("X-RateLimit-Limit", rateLimit.limit.toString());
    }
    if (rateLimit.remaining !== undefined) {
      headers.set("X-RateLimit-Remaining", rateLimit.remaining.toString());
    }
    if (rateLimit.reset !== undefined) {
      headers.set(
        "X-RateLimit-Reset",
        Math.ceil(rateLimit.reset / 1_000).toString(),
      );
    }
    return jsonResponse(response, { headers });
  };
}
