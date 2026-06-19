import { getCohort, getCohortSessions } from "@/services/cohortService";
import {
  getMembershipForBuilder,
  listCohortMembers,
} from "@/services/membershipService";
import type { Cohort, CohortSession, Membership } from "@/types/domain";

/**
 * Cohort context — everything the authenticated "your cohort" home needs in one
 * read: the builder's membership, their cohort, the room (all members incl.
 * self), the sessions, and the next upcoming session. Aggregates the cohort +
 * membership services so the member home is a single call. Read-only.
 *
 * If the builder has only applied (not yet matched), `cohort` is null and the
 * home shows the "your application is in, a cohort is forming" state.
 */

export interface CohortContext {
  membership: Membership | null;
  cohort: Cohort | null;
  /** Everyone in the room, including the builder themselves. */
  members: Membership[];
  sessions: CohortSession[];
  nextSession: CohortSession | null;
}

const EMPTY: CohortContext = {
  membership: null,
  cohort: null,
  members: [],
  sessions: [],
  nextSession: null,
};

export async function getCohortContextForBuilder(
  builderId: string,
): Promise<CohortContext> {
  const membership = await getMembershipForBuilder(builderId);
  if (!membership) {
    return EMPTY;
  }
  if (!membership.cohortId) {
    // Applied but not yet matched into a room.
    return { ...EMPTY, membership };
  }

  const [cohort, members, sessions] = await Promise.all([
    getCohort(membership.cohortId),
    listCohortMembers(membership.cohortId),
    getCohortSessions(membership.cohortId),
  ]);

  const now = Date.now();
  const nextSession =
    sessions.find(
      (s) => s.status === "scheduled" && s.scheduledAt.getTime() >= now,
    ) ?? null;

  return { membership, cohort, members, sessions, nextSession };
}
