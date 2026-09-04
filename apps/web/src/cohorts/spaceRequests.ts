import type { CohortSpaceRequestCreateCommandV1 } from "./contracts";

/**
 * The Cohort-facing projection of a request in the Space-owned queue.
 *
 * This is deliberately a read projection, not a second canonical record.
 * Contact and operator identity remain inside the Space module.
 */
export interface CohortSpaceRequest {
  readonly id: string;
  readonly spaceId: string;
  readonly requestedStartsAt: string;
  readonly requestedEndsAt: string;
  readonly approximateGroupSize: number;
  readonly purposeSummary: string;
  readonly accessNeeds: string | null;
  readonly equipmentNeeds: string | null;
  readonly status:
    | "requested"
    | "accepted"
    | "declined"
    | "expired"
    | "cancelled";
  readonly updatedAt: string;
  readonly expiresAt: string | null;
  readonly operatorResponse: string | null;
  readonly conditions: string | null;
}

export interface CreateSpaceRequest {
  readonly cohortId: string;
  readonly subjectId: string;
  readonly sourceRef: string;
  readonly requestedAt: string;
  readonly request: CohortSpaceRequestCreateCommandV1;
}

export interface WithdrawSpaceRequest {
  readonly cohortId: string;
  readonly subjectId: string;
  readonly spaceId: string;
  readonly requestId: string;
  readonly expectedUpdatedAt: string;
  readonly withdrawnAt: string;
}

/**
 * Seam between Cohort authorization and the Space-owned request queue.
 * Production and test adapters both exercise Cohort capabilities through it.
 */
export interface SpaceRequests {
  create(input: CreateSpaceRequest): Promise<CohortSpaceRequest>;
  list(
    cohortId: string,
    subjectId: string,
  ): Promise<readonly CohortSpaceRequest[]>;
  withdraw(input: WithdrawSpaceRequest): Promise<CohortSpaceRequest>;
}
