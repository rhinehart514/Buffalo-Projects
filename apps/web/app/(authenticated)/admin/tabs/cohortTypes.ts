/**
 * Wire shapes for the operator cohort console. The admin/cohort APIs return
 * JSON, so dates arrive as ISO strings (not the Date-bearing domain types).
 * These mirror the domain types in src/types/domain.ts with string dates.
 */

import type {
  CohortApplicationDetails,
  CohortCadence,
  CohortSessionStatus,
  CohortStatus,
  MatchSignals,
  MembershipRole,
  MembershipStatus,
  SpeakerSource,
} from "@/types/domain";

interface CohortInterestBaseWire {
  id: string;
  source:
    | "open_cohorts_landing"
    | "legacy_waitlist_endpoint"
    | "legacy_waitlist_migration";
  createdAt: string;
  updatedAt: string;
  migratedAt?: string;
}

export type CohortInterestWire =
  | (CohortInterestBaseWire & {
      status: "active";
      email: string;
      exploration?: string;
      communicationConsent: true;
      communicationConsentAt: string;
      unsubscribedAt: null;
    })
  | (CohortInterestBaseWire & {
      status: "unsubscribed";
      unsubscribedAt: string;
    });

export interface BuilderSummaryWire {
  builderId: string;
  name: string | null;
  handle: string | null;
  avatarUrl: string | null;
  location: string | null;
  oneLiner: string | null;
}

export interface MembershipWire {
  id: string;
  builderId: string;
  cohortId: string | null;
  status: MembershipStatus;
  role: MembershipRole;
  signals: MatchSignals;
  application?: CohortApplicationDetails;
  source?: string;
  appliedAt: string;
  matchedAt?: string;
  activatedAt?: string;
  completedAt?: string;
  withdrawnAt?: string;
}

export interface CohortWire {
  id: string;
  name: string;
  status: CohortStatus;
  cadence: CohortCadence;
  theme?: string;
  targetSize?: number;
  startsAt?: string;
  createdAt: string;
  createdBy: string;
}

export interface SpeakerWire {
  id: string;
  name: string;
  didIt: string;
  source?: SpeakerSource;
  url?: string;
}

export interface CohortSessionWire {
  id: string;
  cohortId: string;
  index: number;
  scheduledAt: string;
  meetingUrl?: string;
  speaker?: SpeakerWire;
  focus?: string;
  status: CohortSessionStatus;
}

export type IdentityMap = Record<string, BuilderSummaryWire>;

/** Resolve a builderId to a display name: name → @handle → raw id. */
export function builderName(
  builderId: string,
  identities: IdentityMap,
): string {
  const summary = identities[builderId];
  if (summary?.name) {
    return summary.name;
  }
  if (summary?.handle) {
    return `@${summary.handle}`;
  }
  return builderId;
}

export const SKILL_LEVEL_LABEL: Record<string, string> = {
  new: "New",
  some: "Some",
  experienced: "Experienced",
};

export const SPEAKER_SOURCE_LABEL: Record<SpeakerSource, string> = {
  alum: "Alum",
  operator: "Operator",
  mentor: "Mentor",
  external: "External",
};
