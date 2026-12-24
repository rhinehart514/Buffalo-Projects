import "server-only";

import type { FindOrganizationResult } from "./capabilities";
import { OrganizationClaimRequestError } from "./claimRequests";
import { grantsOnDomain, isClaimable } from "./claimRules";
import type { EmployerReadLink } from "./employerRead";
import { fileClaim, type FileClaimDependencies } from "./fileClaim";

import { shortDay } from "@/organizationRecord/employerAnswer";

/**
 * Answering an Organization's reply link is how it takes its page. The
 * person who answered puts their name on the page in one step, with no
 * separate request to fill in. It is granted at once only when the link went
 * to their own verified address on the Organization's own website domain;
 * anyone else's goes to review with the answer as its evidence.
 */

export interface ReplyClaimSubject {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
}

export interface ReplyClaimDependencies extends Pick<
  FileClaimDependencies,
  "store"
> {
  readonly openLink: (token: string) => Promise<EmployerReadLink | null>;
  readonly findOrganization: (slug: string) => Promise<FindOrganizationResult>;
  readonly now: () => Date;
}

export type ReplyClaimOutcome =
  /** The link has closed or never existed. */
  | { readonly kind: "closed" }
  /** Nothing has been published from this link yet. */
  | { readonly kind: "answer-first" }
  | { readonly kind: "verify-email" }
  /** Someone already holds the page. */
  | { readonly kind: "held" }
  /** The page is now theirs. */
  | {
      readonly kind: "granted";
      readonly organizationSlug: string;
      readonly organizationId: string;
      readonly organizationName: string;
    }
  /** Their name is on it, waiting on a person to confirm. */
  | { readonly kind: "pending"; readonly organizationSlug: string };

/** The grant answering the link from the address it went to earns. */
export const REPLY_LINK_GRANT = {
  reviewerId: "reply-link",
  reason:
    "Answered from the reply link sent to this verified address, on the organization's own website domain.",
} as const;

/** Whether answering from this address is enough to hand over the page. */
export function grantsAtOnce(email: string, link: EmployerReadLink): boolean {
  return (
    email.trim().toLowerCase() === link.recipientEmail &&
    grantsOnDomain(email, link.siteDomain)
  );
}

export async function claimFromReply(
  token: string,
  subject: ReplyClaimSubject,
  dependencies: ReplyClaimDependencies,
): Promise<ReplyClaimOutcome> {
  const link = await dependencies.openLink(token);
  if (!link) {
    return { kind: "closed" };
  }
  let answered: string | undefined;
  for (const item of Object.values(link.published)) {
    if (answered === undefined || item.at > answered) {
      answered = item.at;
    }
  }
  if (!answered) {
    return { kind: "answer-first" };
  }
  if (!subject.emailVerified || !subject.email) {
    return { kind: "verify-email" };
  }
  const { projection } = await dependencies.findOrganization(
    link.organizationSlug,
  );
  if (projection?.organization.id !== link.organizationId) {
    return { kind: "closed" };
  }
  const { organization } = projection;
  if (!isClaimable(organization)) {
    return { kind: "held" };
  }
  try {
    const { granted } = await fileClaim(
      {
        page: projection,
        claimant: { uid: subject.uid, email: subject.email },
        reason: `Answered ${organization.displayName}'s questions from the reply link on ${shortDay(answered)}. The link went to ${link.recipientEmail}.`,
        grant: grantsAtOnce(subject.email, link) ? REPLY_LINK_GRANT : null,
        now: dependencies.now(),
      },
      // Its route joins the team, so nobody is joined twice.
      { store: dependencies.store },
    );
    return granted
      ? {
          kind: "granted",
          organizationSlug: organization.slug,
          organizationId: organization.id,
          organizationName: organization.displayName,
        }
      : { kind: "pending", organizationSlug: organization.slug };
  } catch (error) {
    if (error instanceof OrganizationClaimRequestError && error.pageTaken) {
      return { kind: "held" };
    }
    throw error;
  }
}
