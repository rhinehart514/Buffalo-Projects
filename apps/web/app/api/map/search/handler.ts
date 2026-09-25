import { NextResponse } from "next/server";
import { z } from "zod";

import { recordSearchDemand } from "@/demand/record";
import { describeIntent, type PublicSearchResponse } from "@/map/publicSearch";
import { searchPublicMap, type PublicSearchJev } from "@/map/publicSearchJev";
import type { PublicMapItem } from "@/map/types";

const publicMapLayerSchema = z.enum(["job", "event", "place"]);
const ALL_LAYERS = publicMapLayerSchema.options;
const MAX_BODY_BYTES = 4_096;
const searchRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(240),
    layers: z
      .array(publicMapLayerSchema)
      .min(1)
      .max(ALL_LAYERS.length)
      .transform((layers) => [...new Set(layers)])
      .default([...ALL_LAYERS]),
    limit: z
      .number()
      .int()
      .transform((limit) => Math.max(1, Math.min(limit, 200)))
      .default(100),
    history: z
      .array(
        z
          .object({
            query: z.string().trim().min(1).max(240),
            interpretation: z.string().trim().max(180),
          })
          .strict(),
      )
      .max(3)
      .default([]),
  })
  .strict();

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
}

export function createPublicMapSearchHandler({
  enforceRateLimit,
  getItems,
  jev,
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
    const parsed = searchRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid search request" },
        { status: 400 },
      );
    }
    const items = await getItems();
    const { intent, mode, matches } = await searchPublicMap(
      parsed.data,
      items,
      jev(request),
    );
    recordSearchDemand(request, {
      intent,
      mode,
      layers: parsed.data.layers,
      matches,
      items,
    });
    const response: PublicSearchResponse = {
      query: intent.query,
      goal: intent.goal,
      layers: parsed.data.layers,
      mode,
      interpretation: describeIntent(intent),
      criteria: intent.criteria,
      matches,
    };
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
