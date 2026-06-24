import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getCohort } from "@/services/cohortService";
import { confirmMembership } from "@/services/membershipService";
import { logger } from "@/utils/logger";

/**
 * POST /api/admin/cohort/[id]/confirm — confirm applicants into a cohort.
 * Body: { membershipIds: string[] }. The operator's explicit confirm step —
 * the matcher only proposes; nothing is matched until this runs. Admin-gated.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  const { id } = await params;
  try {
    const body = (await request.json()) as { membershipIds?: string[] };
    const ids = body.membershipIds;
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Select at least one applicant to confirm." },
        { status: 400 },
      );
    }

    const cohort = await getCohort(id);
    if (!cohort) {
      return NextResponse.json(
        { ok: false, error: "Cohort not found" },
        { status: 404 },
      );
    }

    await Promise.all(ids.map((mid) => confirmMembership(mid, id)));

    return NextResponse.json({
      ok: true,
      data: { cohortId: id, confirmed: ids.length },
    });
  } catch (err) {
    logger.error("Confirm cohort members failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to confirm members" },
      { status: 500 },
    );
  }
}
