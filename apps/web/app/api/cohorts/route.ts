import { NextResponse } from "next/server";

import { listPublicCohortProjections } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/** Public summaries only. Private Cohorts are not discoverable here. */
export async function GET(): Promise<Response> {
  try {
    const data = await listPublicCohortProjections(
      createFirestoreCohortRepository(),
    );
    return NextResponse.json({ ok: true, data });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cohorts are unavailable" },
      { status: 503 },
    );
  }
}
