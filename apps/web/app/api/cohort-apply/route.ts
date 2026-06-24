import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { createMembershipApplication } from "@/services/membershipService";
import type { MatchSignals } from "@/types/domain";
import { logger } from "@/utils/logger";

/**
 * POST /api/cohort-apply
 *
 * Authenticated cohort intake. A signed-in builder submits their four match
 * signals (what they're building, what they're stuck on, what they want to
 * learn next, rough skill level) and lands as a pending Membership the operator
 * can match into a cohort. Server-side write via the admin SDK — Firestore rules
 * deny all client writes to memberships.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = await enforce("api.write", decoded.uid);
  if (limited) {
    return limited;
  }

  try {
    const body = (await request.json()) as {
      signals?: Partial<MatchSignals>;
      source?: string;
    };
    const signals = body.signals;
    if (!signals?.stuckOn?.trim() || !signals?.currentBuild?.trim()) {
      return NextResponse.json(
        {
          error:
            "Tell us what you're building and what you're stuck on so we can match you.",
        },
        { status: 400 },
      );
    }

    const result = await createMembershipApplication({
      builderId: decoded.uid,
      signals,
      ...(body.source ? { source: body.source } : {}),
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: "Couldn't read your application — mind checking the fields?" },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { success: true, membershipId: result.membershipId },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Cohort application failed:", err);
    return NextResponse.json(
      { error: "Couldn't save your application. Try again in a moment." },
      { status: 500 },
    );
  }
}
