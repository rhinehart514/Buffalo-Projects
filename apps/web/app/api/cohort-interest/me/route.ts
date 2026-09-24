import { NextResponse } from "next/server";

import { countCohortMembers, isCohortMember } from "@/incubator/interest";
import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/cohort-interest/me
 *
 * Auth: Bearer ID token. Answers whether the signed-in email is on the weekly
 * night's list, so the nav can show a ticket instead of a join button, and how
 * many people are on it — a count only, never who.
 */
export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const [joined, members] = await Promise.all([
    decoded.email ? isCohortMember(decoded.email) : false,
    countCohortMembers(),
  ]);
  return NextResponse.json({ joined, members }, { headers: NO_STORE });
}
