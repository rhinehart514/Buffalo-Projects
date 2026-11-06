import type { CohortPublicSummaryV1 } from "@/cohorts/projections";
import { jsonResponse } from "@/lib/http/response";

/** Public summaries only. Private Cohorts are not discoverable here. */
export async function handlePublicCohorts(
  list: () => Promise<readonly CohortPublicSummaryV1[]>,
): Promise<Response> {
  try {
    return jsonResponse({ ok: true, data: await list() });
  } catch {
    return jsonResponse({ error: "Cohorts are unavailable" }, { status: 503 });
  }
}
