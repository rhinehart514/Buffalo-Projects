import { recordIdSchema } from "@/building/contracts";
import { buildJson } from "@/building/http";
import { getPublicExhibit, listPublicExhibits } from "@/exhibits/service";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed) {
    return rate.response ?? buildJson({ error: "Rate limited" }, 429);
  }
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const cursor = params.get("cursor");
  if (
    (id && !recordIdSchema.safeParse(id).success) ||
    (cursor && !recordIdSchema.safeParse(cursor).success)
  ) {
    return buildJson({ error: "Invalid identifier" }, 400);
  }
  try {
    if (id) {
      const exhibit = await getPublicExhibit(id);
      return buildJson({ exhibit }, exhibit ? 200 : 404);
    }
    return buildJson(
      await listPublicExhibits(cursor, params.get("scienceFair") === "true"),
    );
  } catch {
    return buildJson({ error: "Exhibits are temporarily unavailable" }, 503);
  }
}
