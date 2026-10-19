import { NextResponse } from "next/server";

import { recordSearchDemand, type RecordSearchDemand } from "@/demand/record";
import { searchPublicMap, type PublicSearchJev } from "@/map/publicSearchJev";
import { PublicSearchRequestSchema } from "@/map/searchContract";
import type { PublicMapItem } from "@/map/types";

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
}

export function createPublicMapSearchHandler({
  enforceRateLimit,
  getItems,
  jev,
  record = recordSearchDemand,
}: PublicMapSearchDependencies) {
  return async function handlePublicMapSearch(request: Request) {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Search request is too large" },
        { status: 413 },
      );
    }

    const rateLimit = await enforceRateLimit(request);
    if (!rateLimit.allowed && rateLimit.response) {
      return rateLimit.response;
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const parsed = PublicSearchRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid search request" },
        { status: 400 },
      );
    }
    const items = await getItems();
    const response = await searchPublicMap(parsed.data, items, jev(request));
    record(request, { response, items, surface: "ask" });
    const headers = new Headers({
      "Cache-Control": "private, no-store",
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
    return NextResponse.json(response, { headers });
  };
}
