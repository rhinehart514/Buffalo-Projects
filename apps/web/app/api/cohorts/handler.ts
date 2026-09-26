import { NextResponse } from "next/server";

import type { CohortPublicSummaryV1 } from "@/cohorts/projections";

/** Public summaries only. Private Cohorts are not discoverable here. */
export async function handlePublicCohorts(
  list: () => Promise<readonly CohortPublicSummaryV1[]>,
): Promise<Response> {
  try {
    return NextResponse.json({ ok: true, data: await list() });
  } catch {
    return NextResponse.json(
      { error: "Cohorts are unavailable" },
      { status: 503 },
    );
  }
}
