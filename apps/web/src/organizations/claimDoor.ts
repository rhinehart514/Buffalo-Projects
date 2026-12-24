import "server-only";

import { z } from "zod";

import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "./capabilities";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
} from "./claimRequests";
import { claimsAtOnce, isClaimable } from "./claimRules";
import {
  fileClaim,
  type FileClaimDependencies,
  type JoinTeam,
} from "./fileClaim";
import { claimAdmitted } from "./profilesBeta";

import { defineDoor, type DoorIntentContext } from "@/emailDoor/contracts";
import type { JobPosting } from "@/organizationRecord/offeringContracts";

/**
 * "Is this <Organization>?" answered on an unclaimed page with a work email.
 * The email door proves the address (the person opened the link it sent), so
 * by the time this runs the address is verified. An address on the
 * Organization's own website domain takes the page at once, by the same
 * domain rule a reply link uses; any other address goes to the review queue
 * that has always decided claims. Either way the person is told on the page
 * and in their Team, in our words.
 */

export const claimDoorPayloadSchema = z.object({
  organizationId: z.string().trim().min(1).max(200),
});

/** The grant a verified email on the Organization's own domain earns. */
export const WORK_EMAIL_GRANT = {
  reviewerId: "work-email",
  reason: "A verified email on the organization's own website domain.",
} as const;

export type ClaimDoorOutcome =
  | { readonly kind: "granted"; readonly organizationName: string }
  | { readonly kind: "pending"; readonly organizationName: string }
  | { readonly kind: "held"; readonly organizationName: string }
  | { readonly kind: "beta"; readonly organizationName: string }
  | { readonly kind: "missing" };

export interface ClaimDoorDependencies extends FileClaimDependencies {
  readonly findOrganization: (
    organizationId: string,
  ) => Promise<FindOrganizationResult>;
  /** Keeping a page leads into the Organization's Team, which is in beta. */
  readonly admitted: (email: string) => boolean;
  readonly joinTeam: JoinTeam;
  readonly now: () => Date;
}

export async function claimFromPage(
  payload: z.output<typeof claimDoorPayloadSchema>,
  { uid, email }: DoorIntentContext,
  dependencies: ClaimDoorDependencies,
  /** A job to publish once the page is theirs. */
  posting?: JobPosting,
): Promise<ClaimDoorOutcome> {
  // Outside the beta the request is still kept for a person to review, but
  // nothing is granted at once: a grant leads into the Team, which is in beta.
  const admitted = dependencies.admitted(email);
  const { projection } = await dependencies.findOrganization(
    payload.organizationId,
  );
  if (!projection) {
    return { kind: "missing" };
  }
  const { organization } = projection;
  const organizationName = organization.displayName;
  if (!isClaimable(organization)) {
    return { kind: "held", organizationName };
  }
  try {
    const { granted } = await fileClaim(
      {
        page: projection,
        claimant: { uid, email },
        reason: `Asked on ${organizationName}'s page with the verified work email ${email}.`,
        posting,
        grant:
          admitted && claimsAtOnce(email, organization.canonicalWebsite)
            ? WORK_EMAIL_GRANT
            : null,
        now: dependencies.now(),
      },
      dependencies,
    );
    return {
      kind: granted ? "granted" : admitted ? "pending" : "beta",
      organizationName,
    };
  } catch (error) {
    if (error instanceof OrganizationClaimRequestError && error.pageTaken) {
      return { kind: "held", organizationName };
    }
    throw error;
  }
}

/** The one dark line the person reads when the link lands them back on the page. */
export function claimDoorSaid(outcome: ClaimDoorOutcome): string {
  switch (outcome.kind) {
    case "granted":
      return `You keep ${outcome.organizationName}'s page now. Its controls are right here.`;
    case "pending":
      return `Sent for review. The answer shows here, usually within a day.`;
    case "held":
      return `Someone already keeps ${outcome.organizationName}'s page. Ask them to add you to its team.`;
    case "beta":
      return `Your request to keep ${outcome.organizationName}'s page is saved for review. Nothing on the page changes until a person approves it.`;
    case "missing":
      return "That page isn't available anymore. Nothing changed.";
  }
}

/**
 * The door intent, listed in `composition/emailDoor.ts`, which hands in the
 * Team's join so Organizations need not reach into Teams.
 */
export function organizationClaimDoor(
  joinTeam: JoinTeam,
  overrides: Partial<ClaimDoorDependencies> = {},
) {
  return defineDoor({
    kind: "organizationClaim",
    phrase: "keep your organization's page",
    payload: claimDoorPayloadSchema,
    unreadable: claimDoorSaid({ kind: "missing" }),
    finish: async (payload, context) => {
      const outcome = await claimFromPage(payload, context, {
        findOrganization: (organizationId) =>
          findPublicOrganization({ idOrSlug: organizationId }),
        store: createOrganizationClaimRequestStore(),
        admitted: claimAdmitted,
        now: () => new Date(),
        joinTeam,
        ...overrides,
      });
      return { said: claimDoorSaid(outcome) };
    },
  });
}
