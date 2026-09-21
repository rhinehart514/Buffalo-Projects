import { recordIdSchema } from "@/building/contracts";
import { buildJson } from "@/building/http";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getPublicAsk, listPublicAsks } from "@/projectAsks/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed)
    {return rate.response ?? buildJson({ error: "Rate limited" }, 429);}
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const cursor = params.get("cursor");
  const query = params.get("query") ?? "";
  if (
    (id && !recordIdSchema.safeParse(id).success) ||
    (cursor && !recordIdSchema.safeParse(cursor).success) ||
    query.length > 120
  ) {
    return buildJson({ error: "Invalid search parameters" }, 400);
  }
  try {
    if (id) {
      const ask = await getPublicAsk(id);
      return buildJson({ ask }, ask ? 200 : 404);
    }
    return buildJson(await listPublicAsks(cursor, query));
  } catch {
    return buildJson({ error: "Public asks are temporarily unavailable" }, 503);
  }
}
