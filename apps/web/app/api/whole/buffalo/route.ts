import { readBuffaloAnswer } from "@/intent/readRows";
import { buildJson, httpResponse } from "@/lib/http/response";
import { wholeOpen } from "@/whole/gate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/whole/buffalo: everything open in Buffalo today, as rows. All of
 * it is public. A browser keeps its copy but asks each time, so closing the
 * gate or an employer leaving takes effect at once and nothing is sent twice.
 * Over 3 MB plain: `lib/http/gzippedPaths.json` has Next zip it.
 */
export async function GET(request: Request) {
  if (!wholeOpen()) {
    return buildJson({ error: "Not found" }, 404);
  }
  const { etag, json } = await readBuffaloAnswer(new Date());
  const headers = new Headers({
    "Cache-Control": "private, no-cache",
    "Content-Type": "application/json",
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
  });
  const has = request.headers.get("If-None-Match")?.split(/,\s*/u) ?? [];
  if (has.includes(etag)) {
    return httpResponse(null, { status: 304, headers });
  }
  return httpResponse(json, { headers });
}
