import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  CohortMembershipError,
  confirmMemberships,
} from "@/services/membershipService";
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

    const confirmed = await confirmMemberships(ids, id);

    return NextResponse.json({
      ok: true,
      data: { cohortId: id, confirmed },
    });
  } catch (err) {
    if (err instanceof CohortMembershipError) {
      return NextResponse.json(
        { ok: false, error: err.message, code: err.code },
        { status: 409 },
      );
    }
    logger.error("Confirm cohort members failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to confirm members" },
      { status: 500 },
    );
  }
}
