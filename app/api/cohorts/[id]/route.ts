import { NextResponse } from "next/server";

import {
  getCohort,
  getCohortBySlug,
  getSessions,
} from "@/services/cohortService";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    // Try by document ID first, fall back to slug
    let cohort = await getCohort(id);
    if (!cohort) {
      cohort = await getCohortBySlug(id);
    }
    if (!cohort) {
      return NextResponse.json({ error: "Cohort not found" }, { status: 404 });
    }

    const sessions = await getSessions(cohort.id);
    return NextResponse.json({ cohort, sessions });
  } catch (err) {
    console.error("Error fetching cohort:", err);
    return NextResponse.json(
      { error: "Failed to fetch cohort" },
      { status: 500 },
    );
  }
}
