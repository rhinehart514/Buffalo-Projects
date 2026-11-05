import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { jsonResponse } from "@/lib/http/response";

/** Returns the intentionally small public Cohort summary by id or slug. */
export async function readPublicCohort(cohortId: string): Promise<Response> {
  try {
    const data = await getPublicCohortProjection(
      createFirestoreCohortRepository(),
      cohortId,
    );
    if (!data) {
      return jsonResponse({ error: "Cohort is unavailable" }, { status: 404 });
    }
    return jsonResponse({ ok: true, data });
  } catch {
    return jsonResponse({ error: "Cohort is unavailable" }, { status: 404 });
  }
}
