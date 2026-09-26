import { recordIdSchema } from "@/building/contracts";
import { buildJson } from "@/building/http";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getPublicOutput, listPublicOutputs } from "@/weeklyProduction/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed)
    {return rate.response ?? buildJson({ error: "Rate limited" }, 429);}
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
      const output = await getPublicOutput(id);
      return buildJson({ output }, output ? 200 : 404);
    }
    return buildJson(await listPublicOutputs(cursor));
  } catch {
    return buildJson(
      { error: "The production record is temporarily unavailable" },
      503,
    );
  }
}
