import "server-only";

import type { OrganizationClaimRequestStore } from "./claimRequests";
import type { ClaimGrant } from "./claimRules";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import type { JobPosting } from "@/organizationRecord/offeringContracts";
import { logger } from "@/utils/logger";

/** Puts whoever was granted the page on the team that speaks for it. */
export type JoinTeam = (input: {
  organizationId: string;
  name: string;
  uid: string;
}) => Promise<object | void>;

export interface FileClaimDependencies {
  readonly store: Pick<
    OrganizationClaimRequestStore,
    "createPending" | "review"
  >;
  /** The Team is above Organizations, so its owner hands this in. */
  readonly joinTeam?: JoinTeam;
}

export interface FiledClaim {
  readonly requestId: string;
  /** False when this person had already asked for the page. */
  readonly created: boolean;
  readonly granted: boolean;
}

/**
 * Whoever a granted claim names joins the Organization's team. A failed join
 * never takes the grant back: the grant decides who keeps the page.
 */
export async function joinAfterGrant(
  organization: { readonly id: string; readonly displayName: string },
  uid: string,
  joinTeam: JoinTeam | undefined,
): Promise<void> {
  try {
    await joinTeam?.({
      organizationId: organization.id,
      name: organization.displayName,
      uid,
    });
  } catch (error) {
    logger.warn("Organization team not joined after a granted claim", {
      organizationId: organization.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Every claim on a listed Organization's page: the request is filed, and with
 * `grant` it is approved and the person joins the Organization's team.
 */
export async function fileClaim(
  input: {
    readonly page: Pick<
      OrganizationPublicProjectionV1,
      "organization" | "generatedAt"
    >;
    readonly claimant: { readonly uid: string; readonly email: string };
    readonly reason: string;
    readonly evidenceUrls?: readonly string[];
    /** A job to publish once the page is theirs. */
    readonly posting?: JobPosting | undefined;
    /** Who approves it now and why; null leaves it for a person to review. */
    readonly grant: ClaimGrant | null;
    readonly now: Date;
  },
  { store, joinTeam }: FileClaimDependencies,
): Promise<FiledClaim> {
  const { page, claimant, grant, now } = input;
  const { organization, generatedAt } = page;
  const { request, created } = await store.createPending({
    organizationId: organization.id,
    organizationSlug: organization.slug,
    organizationRevision: organization.revision,
    organization: {
      schemaVersion: 1,
      ...organization,
      createdAt: generatedAt,
      updatedAt: generatedAt,
    },
    claimantSubjectId: claimant.uid,
    claimantEmail: claimant.email,
    reason: input.reason,
    evidenceUrls: input.evidenceUrls ?? [],
    posting: input.posting,
    now,
  });
  if (!grant) {
    return { requestId: request.id, created, granted: false };
  }
  await store.review({
    requestId: request.id,
    reviewerId: grant.reviewerId,
    decision: "approve",
    reason: grant.reason,
    now,
  });
  await joinAfterGrant(organization, claimant.uid, joinTeam);
  return { requestId: request.id, created, granted: true };
}
