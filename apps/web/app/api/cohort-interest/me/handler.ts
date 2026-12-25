import { verifyBuilderSubject } from "@/builders/requestAuth";
import type { CohortRoom } from "@/incubator/cohortRoom";
import { countCohortMembers, isCohortMember } from "@/incubator/interest";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { jsonResponse } from "@/lib/http/response";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

const NO_STORE = { "Cache-Control": CACHE_CONTROL.noStore };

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
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const caller = await dependencies.authenticate(request);
  if (!caller) {
    return jsonResponse(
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
  return jsonResponse(body, { headers: NO_STORE });
}
