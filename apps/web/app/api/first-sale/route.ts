import { readJsonBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { firstSaleOpen } from "@/plan/gate";
import { planFor } from "@/plan/planFor";
import { firstSaleRequestSchema } from "@/plan/request";
import { planRules } from "@/plan/rules";
import { todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";
/** A hundred answers fit well inside it. */
const MOST_BYTES = 64_000;

/** POST /api/first-sale: the plan for what they sell and what came back. Keeps nothing. */
export async function POST(request: Request) {
  if (!firstSaleOpen()) {
    return buildJson({ error: "Not found" }, 404);
  }
  const body = await readJsonBody(request, { maxBytes: MOST_BYTES }).catch(
    () => null,
  );
  const asked = firstSaleRequestSchema.safeParse(body);
  if (!asked.success) {
    return buildJson({ error: "Say what you sell, and check the days." }, 400);
  }
  const today = todayIso();
  return buildJson({
    today,
    plan: planFor({
      ...asked.data,
      today,
      rules: planRules(),
      sources: { events: [] },
    }),
  });
}
