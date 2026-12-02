import { z } from "zod";

import type { RateLimitResult } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import {
  quickFind,
  quickFindEntries,
  type QuickFindResult,
} from "@/map/quickFind";
import type { PublicMapItem } from "@/map/types";

/** `?q=`: what a person typed into the command palette. */
export const QuickFindQuerySchema = z.object({
  q: z.string().trim().min(1).max(80),
});

export type QuickFindResponse = QuickFindResult;

interface QuickFindDependencies {
  rateLimit: (request: Request) => Promise<RateLimitResult>;
  getItems: () => Promise<readonly PublicMapItem[]>;
}

/**
 * GET /api/search?q= — jobs, events and organizations whose names hold the
 * typed letters, a few of each, from the Map's published records.
 */
export function createQuickFindHandler({
  rateLimit,
  getItems,
}: QuickFindDependencies) {
  return async function handleQuickFind(request: Request) {
    const limit = await rateLimit(request);
    if (!limit.allowed) {
      return limit.response;
    }
    const parsed = QuickFindQuerySchema.safeParse({
      q: new URL(request.url).searchParams.get("q") ?? "",
    });
    if (!parsed.success) {
      return jsonResponse(
        { error: "Search needs 1 to 80 characters in q" },
        { status: 400 },
      );
    }
    const body: QuickFindResponse = quickFind(
      quickFindEntries(await getItems()),
      parsed.data.q,
    );
    return jsonResponse(body, {
      headers: {
        "Cache-Control": "public, max-age=30, s-maxage=60, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
