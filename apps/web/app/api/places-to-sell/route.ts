import { openKernel } from "@/capabilities/all";
import { getCapability } from "@/capabilities/http";
import { CACHE_CONTROL as HTTP_CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logFeedRead } from "@/ops/mcpUsage";
import { findPlacesToSell } from "@/selling/capability";
import { searchSellingPlaces, sellingSearchSchema } from "@/selling/search";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const KNOWN_PARAMS = new Set([
  "q",
  "query",
  "makes",
  "kind",
  "town",
  "status",
  "limit",
  "placeId",
  "via",
]);

function errorResponse(message: string, status = 400) {
  return jsonResponse(
    { error: message },
    { status, headers: { "Cache-Control": HTTP_CACHE_CONTROL.noStore } },
  );
}

/** GET /api/places-to-sell: the find_places_to_sell tool over HTTP, same filters and output. */
export async function GET(request: Request) {
  logFeedRead(request, "/api/places-to-sell");
  const kernel = openKernel();
  if (kernel.get(findPlacesToSell.name)) {
    return getCapability(kernel, findPlacesToSell.name, request, {
      q: "query",
    });
  }
  const params = new URL(request.url).searchParams;
  const unknown = [...params.keys()].find((key) => !KNOWN_PARAMS.has(key));
  if (unknown) {
    return errorResponse(`Unknown parameter: ${unknown}`);
  }
  const text = (name: string) => params.get(name) ?? undefined;
  const limit = text("limit");
  const parsed = sellingSearchSchema.safeParse({
    query: text("q") ?? text("query"),
    makes: text("makes"),
    kind: text("kind"),
    town: text("town"),
    status: text("status"),
    placeId: text("placeId"),
    limit:
      limit === undefined
        ? undefined
        : limit.trim() === ""
          ? Number.NaN
          : Number(limit),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".");
    return errorResponse(
      issue && where
        ? `${where}: ${issue.message}`
        : "Invalid query parameters",
    );
  }
  const response = jsonResponse(await searchSellingPlaces(parsed.data));
  response.headers.set(
    "Cache-Control",
    "public, max-age=30, s-maxage=300, must-revalidate",
  );
  response.headers.set("Vary", "Accept");
  return response;
}
