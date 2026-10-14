import { NextResponse } from "next/server";

import type { CohortRoom } from "@/incubator/cohortRoom";
import { countCohortMembers, isCohortMember } from "@/incubator/interest";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

const NO_STORE = { "Cache-Control": "no-store" };

export interface CohortRoomDependencies {
  enforceRateLimit: (
    request: Request,
  ) => Promise<{ allowed: boolean; response?: Response }>;
  authenticate: (request: Request) => Promise<{
    uid: string;
    email: string | null;
    emailVerified: boolean;
  } | null>;
  isMember: (email: string) => Promise<boolean>;
  countMembers: () => Promise<number>;
}

const liveDependencies: CohortRoomDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  authenticate: (request) => verifyBuilderSubject(request),
  isMember: isCohortMember,
  countMembers: countCohortMembers,
};

/**
 * GET /api/cohort-interest/me
 *
 * Auth: Bearer ID token. Answers whether the signed-in email is on the weekly
 * night's list, so the nav can show a ticket instead of a join button, and how
 * many people are on it — a count only, never who.
 */
export async function handleCohortRoom(
  request: Request,
  dependencies: CohortRoomDependencies = liveDependencies,
): Promise<Response> {
  const rateLimit = await dependencies.enforceRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const caller = await dependencies.authenticate(request);
  if (!caller) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const [joined, members] = await Promise.all([
    // Membership is keyed by email; an unverified address could be anyone's.
    caller.email && caller.emailVerified
      ? dependencies.isMember(caller.email)
      : false,
    dependencies.countMembers(),
  ]);
  const body: CohortRoom = { joined, members };
  return NextResponse.json(body, { headers: NO_STORE });
}
