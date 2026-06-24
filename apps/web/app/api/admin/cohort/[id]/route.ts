import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getCohort, getCohortSessions } from "@/services/cohortService";
import { getBuilderSummaries } from "@/services/domainService";
import { listCohortMembers } from "@/services/membershipService";
import { logger } from "@/utils/logger";

/**
 * GET /api/admin/cohort/[id] — one cohort with its room and sessions, for the
 * operator's expanded view: the cohort record, its confirmed members (resolved
 * to identities), and the scheduled sessions. Admin-gated.
 */
export async function GET(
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
    const cohort = await getCohort(id);
    if (!cohort) {
      return NextResponse.json(
        { ok: false, error: "Cohort not found" },
        { status: 404 },
      );
    }

    const [members, sessions] = await Promise.all([
      listCohortMembers(id),
      getCohortSessions(id),
    ]);
    const identities = await getBuilderSummaries(
      members.map((m) => m.builderId),
    );

    return NextResponse.json({
      ok: true,
      data: { cohort, members, sessions, identities },
    });
  } catch (err) {
    logger.error("Load cohort detail failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load cohort" },
      { status: 500 },
    );
  }
}
