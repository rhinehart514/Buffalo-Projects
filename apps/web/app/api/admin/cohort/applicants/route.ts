import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { getBuilderSummaries } from "@/services/domainService";
import { listApplicants } from "@/services/membershipService";
import { logger } from "@/utils/logger";

/**
 * GET /api/admin/cohort/applicants — pending applicants and their complete
 * signals. The operator forms the first rooms by hand; no algorithmic theater.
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
    // Resolve applicant identities so the operator sees people, not raw ids.
    const identities = await getBuilderSummaries(
      applicants.map((m) => m.builderId),
    );
    return NextResponse.json({
      ok: true,
      data: { applicants, identities },
    });
  } catch (err) {
    logger.error("List applicants failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load applicants" },
      { status: 500 },
    );
  }
}
