import { NextResponse } from "next/server";

import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** Returns the intentionally small public Cohort summary by id or slug. */
export async function GET(
  _request: Request,
  { params }: Params,
): Promise<Response> {
  const { cohortId } = await params;
  try {
    const data = await getPublicCohortProjection(
      createFirestoreCohortRepository(),
      cohortId,
    );
    if (!data) {
      return NextResponse.json(
        { ok: false, error: "Cohort is unavailable" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, data });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cohort is unavailable" },
      { status: 404 },
    );
  }
}
