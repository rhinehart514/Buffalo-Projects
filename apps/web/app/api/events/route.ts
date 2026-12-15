import { searchEventsMcpInputSchema } from "@buffalo/schema";

import { searchAgentEvents, type SearchEventsInput } from "@/events/mcp";
import { CACHE_CONTROL as HTTP_CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logFeedRead } from "@/ops/mcpUsage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const KNOWN_PARAMS = new Set([
  "q",
  "query",
  "topic",
  "from",
  "to",
  "host",
  "venue",
  "type",
  "newSince",
  "detail",
  "offset",
  "limit",
  "via",
]);

function errorResponse(message: string, status = 400) {
  return jsonResponse(
    { error: message },
    { status, headers: { "Cache-Control": HTTP_CACHE_CONTROL.noStore } },
  );
}

/**
 * The query string as search_events' input: `q` or `query` for words, `topic`
 * repeated or comma-separated, numbers for offset and limit. `via` only says
 * where the link was handed out, for the usage count.
 */
type EventsQuery =
  | { ok: true; input: SearchEventsInput }
  | { ok: false; error: string };

function readEventsQuery(params: URLSearchParams): EventsQuery {
  const unknown = [...params.keys()].find((key) => !KNOWN_PARAMS.has(key));
  if (unknown) {
    return { ok: false, error: `Unknown parameter: ${unknown}` };
  }
  const text = (name: string) => params.get(name) ?? undefined;
  const number = (name: string) => {
    const value = params.get(name);
    if (value === null) {
      return undefined;
    }
    return value.trim() === "" ? Number.NaN : Number(value);
  };
  const topics = params
    .getAll("topic")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  const input = {
    query: text("q") ?? text("query"),
    topic: topics.length > 0 ? topics : undefined,
    from: text("from"),
    to: text("to"),
    host: text("host"),
    venue: text("venue"),
    type: text("type"),
    newSince: text("newSince"),
    detail: text("detail"),
    offset: number("offset"),
    limit: number("limit"),
  };
  const parsed = searchEventsMcpInputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".");
    return {
      ok: false,
      error:
        issue && where
          ? `${where}: ${issue.message}`
          : "Invalid query parameters",
    };
  }
  return { ok: true, input: parsed.data };
}

/** GET /api/events: the search_events tool over HTTP, same filters and output. */
export async function GET(request: Request) {
  logFeedRead(request, "/api/events");
  const query = readEventsQuery(new URL(request.url).searchParams);
  if (!query.ok) {
    return errorResponse(query.error);
  }
  try {
    const response = jsonResponse(await searchAgentEvents(query.input));
    response.headers.set(
      "Cache-Control",
      "public, max-age=30, s-maxage=300, must-revalidate",
    );
    response.headers.set("Vary", "Accept");
    return response;
  } catch {
    return errorResponse("Events are temporarily unavailable", 503);
  }
}
