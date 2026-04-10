import { NextResponse } from "next/server";

import { listCohorts } from "@/services/cohortService";
import type { CohortStatus } from "@/types/accelerator";

const VALID_STATUSES = new Set(["upcoming", "active", "completed"]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const status =
      statusParam && VALID_STATUSES.has(statusParam)
        ? (statusParam as CohortStatus)
        : undefined;

    const cohorts = await listCohorts(status);
    return NextResponse.json({ cohorts });
  } catch (err) {
    console.error("Error listing cohorts:", err);
    return NextResponse.json(
      { error: "Failed to list cohorts" },
      { status: 500 },
    );
  }
}
