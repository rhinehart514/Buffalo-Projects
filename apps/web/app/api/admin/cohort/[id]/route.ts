import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  getCohort,
  getCohortSessions,
  setCohortStatus,
} from "@/services/cohortService";
import { getBuilderSummaries } from "@/services/domainService";
import { listCohortMembers } from "@/services/membershipService";
import type { CohortStatus } from "@/types/domain";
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

/** Move the room through its real operating lifecycle. */
export async function PATCH(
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
    const body = (await request.json()) as { status?: CohortStatus };
    if (body.status !== "active" && body.status !== "completed") {
      return NextResponse.json(
        { ok: false, error: "Status must be active or completed." },
        { status: 400 },
      );
    }
    await setCohortStatus(id, body.status);
    return NextResponse.json({ ok: true, data: { id, status: body.status } });
  } catch (err) {
    logger.error("Update cohort status failed:", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to update cohort",
      },
      { status: 409 },
    );
  }
}
