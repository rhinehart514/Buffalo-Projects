import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { createCohort, listCohorts } from "@/services/cohortService";
import type { CohortCadence } from "@/types/domain";
import { logger } from "@/utils/logger";

/**
 * GET  /api/admin/cohort — list all cohorts (operator console).
 * POST /api/admin/cohort — create a cohort. Admin-gated; server-side write.
 */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }
  try {
    const cohorts = await listCohorts();
    return NextResponse.json({ ok: true, data: cohorts });
  } catch (err) {
    logger.error("List cohorts failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to list cohorts" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }
  try {
    const body = (await request.json()) as {
      name?: string;
      cadence?: CohortCadence;
      theme?: string;
      targetSize?: number;
    };
    if (!body.name?.trim()) {
      return NextResponse.json(
        { ok: false, error: "A cohort name is required." },
        { status: 400 },
      );
    }
    if (
      body.targetSize !== undefined &&
      (!Number.isInteger(body.targetSize) ||
        body.targetSize < 4 ||
        body.targetSize > 6)
    ) {
      return NextResponse.json(
        { ok: false, error: "A cohort holds 4 to 6 builders." },
        { status: 400 },
      );
    }
    const id = await createCohort({
      name: body.name,
      ...(body.cadence ? { cadence: body.cadence } : {}),
      ...(body.theme ? { theme: body.theme } : {}),
      ...(typeof body.targetSize === "number"
        ? { targetSize: body.targetSize }
        : {}),
      createdBy: admin.uid,
    });
    return NextResponse.json({ ok: true, data: { id } }, { status: 201 });
  } catch (err) {
    logger.error("Create cohort failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to create cohort" },
      { status: 500 },
    );
  }
}
