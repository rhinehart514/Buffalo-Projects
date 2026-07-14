import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import {
  CohortMembershipError,
  createMembershipApplication,
} from "@/services/membershipService";
import type { CohortApplicationDetails, MatchSignals } from "@/types/domain";
import { logger } from "@/utils/logger";

/**
 * POST /api/cohort-apply
 *
 * Authenticated cohort intake. A signed-in builder submits their four match
 * room signals (their build, blocker, learning direction, useful experience,
 * and rough level) plus private intake context. The pending Membership is what
 * an operator reviews to form a cohort by hand. Firestore rules deny all client
 * writes to memberships.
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
      application?: Partial<CohortApplicationDetails>;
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

    const artifactUrl = body.application?.artifactUrl?.trim();
    if (artifactUrl) {
      try {
        const parsed = new URL(artifactUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("unsupported protocol");
        }
      } catch {
        return NextResponse.json(
          { error: "Work sample must be a valid http(s) link." },
          { status: 400 },
        );
      }
    }

    const result = await createMembershipApplication({
      builderId: decoded.uid,
      signals,
      application: {
        ...body.application,
        ...(decoded.email ? { contactEmail: decoded.email } : {}),
      },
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
    if (
      err instanceof CohortMembershipError &&
      err.code === "already_in_active_cohort"
    ) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    logger.error("Cohort application failed:", err);
    return NextResponse.json(
      { error: "Couldn't save your application. Try again in a moment." },
      { status: 500 },
    );
  }
}
