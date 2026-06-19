import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { getCohortContextForBuilder } from "@/services/cohortContextService";
import { logger } from "@/utils/logger";

/**
 * GET /api/cohort/me — the authenticated builder's cohort context for the
 * "your cohort" home: their membership, their cohort + room, the sessions, and
 * the next session. Read-only; the member home renders off this single call.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforce("api.read", decoded.uid);
  if (limited) {
    return limited;
  }

  try {
    const context = await getCohortContextForBuilder(decoded.uid);
    return NextResponse.json({ ok: true, data: context });
  } catch (err) {
    logger.error("Cohort context load failed:", err);
    return NextResponse.json(
      { ok: false, error: "Couldn't load your cohort right now." },
      { status: 500 },
    );
  }
}
