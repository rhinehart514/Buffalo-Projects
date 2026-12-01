import "server-only";

import { z } from "zod";

import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "./capabilities";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
  type OrganizationClaimRequestStore,
} from "./claimRequests";
import { grantsOnDomain, websiteDomain } from "./employerRead";

import { admittedToProfilesBeta } from "@/domain/profilesBeta";
import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";
import { waitlistStanding } from "@/waitlist/store";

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

/** The reviewer recorded on a grant that a work email on the domain earned. */
export const WORK_EMAIL_REVIEWER = "work-email";

/**
 * Addresses anyone can have. A page whose website sits on one of these is
 * never taken over by an address there.
 */
const SHARED_MAILBOXES = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

/** Whether this verified address may take the page without a person reviewing it. */
export function claimsAtOnce(
  email: string,
  canonicalWebsite: string | null,
): boolean {
  const domain = email.split("@").at(-1)?.trim().toLowerCase() ?? "";
  return (
    !SHARED_MAILBOXES.has(domain) &&
    grantsOnDomain(email, websiteDomain(canonicalWebsite))
  );
}

export type ClaimDoorOutcome =
  | { readonly kind: "granted"; readonly organizationName: string }
  | { readonly kind: "pending"; readonly organizationName: string }
  | { readonly kind: "held"; readonly organizationName: string }
  | { readonly kind: "beta"; readonly organizationName: string }
  | { readonly kind: "missing" };

export interface ClaimDoorDependencies {
  readonly findOrganization: (
    organizationId: string,
  ) => Promise<FindOrganizationResult>;
  readonly store: Pick<
    OrganizationClaimRequestStore,
    "createPending" | "review"
  >;
  /** Keeping a page leads into the Organization's Team, which is in beta. */
  readonly admitted: (email: string) => Promise<boolean>;
  /** Puts whoever was granted the page on the team that speaks for it. */
  readonly joinTeam: (input: {
    organizationId: string;
    name: string;
    uid: string;
  }) => Promise<object | void>;
  readonly now: () => Date;
}

export async function claimFromPage(
  payload: z.output<typeof claimDoorPayloadSchema>,
  { uid, email }: DoorIntentContext,
  dependencies: ClaimDoorDependencies,
): Promise<ClaimDoorOutcome> {
  // Outside the beta the request is still kept for a person to review, but
  // nothing is granted at once: a grant leads into the Team, which is in beta.
  const admitted = await dependencies.admitted(email);
  const found = await dependencies.findOrganization(payload.organizationId);
  if (!found.found || !found.projection) {
    return { kind: "missing" };
  }
  const { organization } = found.projection;
  const name = organization.displayName;
  if (
    organization.stewardship !== "unclaimed" &&
    organization.stewardship !== "pending"
  ) {
    return { kind: "held", organizationName: name };
  }
  const now = dependencies.now();
  const atOnce = admitted && claimsAtOnce(email, organization.canonicalWebsite);
  try {
    const { request } = await dependencies.store.createPending({
      organizationId: organization.id,
      organizationSlug: organization.slug,
      organizationRevision: organization.revision,
      organization: {
        schemaVersion: 1,
        ...organization,
        createdAt: found.projection.generatedAt,
        updatedAt: found.projection.generatedAt,
      },
      claimantSubjectId: uid,
      claimantEmail: email,
      reason: `Asked on ${name}'s page with the verified work email ${email}.`,
      evidenceUrls: [],
      now,
    });
    if (!admitted) {
      return { kind: "beta", organizationName: name };
    }
    if (!atOnce) {
      return { kind: "pending", organizationName: name };
    }
    await dependencies.store.review({
      requestId: request.id,
      reviewerId: WORK_EMAIL_REVIEWER,
      decision: "approve",
      reason:
        "A verified email on the organization's own website domain, opened from the page's link.",
      now,
    });
  } catch (error) {
    if (
      error instanceof OrganizationClaimRequestError &&
      (error.code === "unavailable" || error.code === "already_exists")
    ) {
      return { kind: "held", organizationName: name };
    }
    throw error;
  }
  // A failure here never takes the grant back; the page's grant decides.
  await dependencies
    .joinTeam({ organizationId: organization.id, name, uid })
    .catch(() => undefined);
  return { kind: "granted", organizationName: name };
}

/** The one dark line the person reads when the link lands them back on the page. */
export function claimDoorSaid(outcome: ClaimDoorOutcome): string {
  switch (outcome.kind) {
    case "granted":
      return `You keep ${outcome.organizationName}'s page now. Its controls are right here.`;
    case "pending":
      return `Sent for review. The answer shows here and in your Team, usually within a day.`;
    case "held":
      return `${outcome.organizationName}'s page is already claimed. Ask whoever keeps it to add you to its team.`;
    case "beta":
      return `Your claim on ${outcome.organizationName}'s page is saved for review. Teams are in a private beta, so nothing on the page changes until a person approves it.`;
    case "missing":
      return "That page isn't available anymore. Nothing changed.";
  }
}

/**
 * The same admission /app uses: the env lists, or an admitted waitlist entry
 * for this verified address. A failed waitlist read keeps the person out, so
 * their request still waits for a person instead of being lost.
 */
async function admittedByListOrWaitlist(email: string): Promise<boolean> {
  const subject = { email, emailVerified: true, isAdmin: false };
  if (admittedToProfilesBeta(subject)) {
    return true;
  }
  try {
    return admittedToProfilesBeta(subject, await waitlistStanding(email));
  } catch (error) {
    console.error("[organizations] claim admission read failed", error);
    return false;
  }
}

/**
 * The door intent, registered in `emailDoor/intents.ts`, which hands in the
 * Team's join so Organizations need not reach into Teams.
 */
export function organizationClaimDoor(
  joinTeam: ClaimDoorDependencies["joinTeam"],
  overrides: Partial<ClaimDoorDependencies> = {},
): DoorIntentHandler {
  return async (payload, context) => {
    const parsed = claimDoorPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      return { said: claimDoorSaid({ kind: "missing" }) };
    }
    const outcome = await claimFromPage(parsed.data, context, {
      findOrganization: (organizationId) =>
        findPublicOrganization({ idOrSlug: organizationId }),
      store: createOrganizationClaimRequestStore(),
      admitted: admittedByListOrWaitlist,
      now: () => new Date(),
      joinTeam,
      ...overrides,
    });
    return { said: claimDoorSaid(outcome) };
  };
}
