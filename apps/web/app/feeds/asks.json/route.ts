import { recordIdSchema } from "@buffalo/schema";

import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { buildJson } from "@/lib/http/response";
import { askJsonFeed, askStatusFilter } from "@/projectAsks/core";
import { listPublicAsks } from "@/projectAsks/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed) {
    return rate.response ?? buildJson({ error: "Rate limited" }, 429);
  }
  const params = new URL(request.url).searchParams;
  const cursor = params.get("cursor");
  const query = params.get("query") ?? "";
  const status = askStatusFilter(params.get("status"));
  if (
    !status ||
    (cursor && !recordIdSchema.safeParse(cursor).success) ||
    query.length > 120
  ) {
    return buildJson({ error: "Invalid query" }, 400);
  }
  try {
    const page = await listPublicAsks(cursor, query, status);
    const feed = askJsonFeed(page.asks, page.nextCursor);
    return new Response(JSON.stringify(feed), {
      headers: {
        "Content-Type": "application/feed+json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return buildJson({ error: "The feed is temporarily unavailable" }, 503);
  }
}
