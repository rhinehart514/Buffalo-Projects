import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getBuilderSummaries } from "@/services/domainService";
import { proposeGroups } from "@/services/matcherService";
import { listApplicants } from "@/services/membershipService";
import { logger } from "@/utils/logger";

/**
 * GET /api/admin/cohort/applicants — the operator queue: pending applicants plus
 * the matcher's PROPOSED groups (deterministic; the operator confirms every
 * match, nothing is auto-assigned). Admin-gated.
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
    const applicants = await listApplicants();
    const proposed = proposeGroups(
      applicants.map((m) => ({ builderId: m.builderId, signals: m.signals })),
    );
    // Resolve applicant identities so the operator sees people, not raw ids.
    const identities = await getBuilderSummaries(
      applicants.map((m) => m.builderId),
    );
    return NextResponse.json({
      ok: true,
      data: { applicants, proposed, identities },
    });
  } catch (err) {
    logger.error("List applicants failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load applicants" },
      { status: 500 },
    );
  }
}
