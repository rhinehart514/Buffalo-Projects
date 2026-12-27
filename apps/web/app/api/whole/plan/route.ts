import { readJsonBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { planFor } from "@/plan/planFor";
import { firstSaleRequestSchema } from "@/plan/request";
import { planRules } from "@/plan/rules";
import { todayIso } from "@/time/buffaloDate";
import { wholeOpen } from "@/whole/gate";

export const dynamic = "force-dynamic";
const MOST_BYTES = 64_000;

/** POST /api/whole/plan: the way to a first sale from what they said. Keeps nothing. */
export async function POST(request: Request) {
  if (!wholeOpen()) {
    return buildJson({ error: "Not found" }, 404);
  }
  const body = await readJsonBody(request, { maxBytes: MOST_BYTES }).catch(
    () => null,
  );
  const asked = firstSaleRequestSchema.safeParse(body);
  if (!asked.success) {
    return buildJson({ error: "Say what you sell, and check the days." }, 400);
  }
  return buildJson({
    plan: planFor({
      ...asked.data,
      today: todayIso(),
      rules: planRules(),
      sources: { events: [] },
    }),
  });
}
