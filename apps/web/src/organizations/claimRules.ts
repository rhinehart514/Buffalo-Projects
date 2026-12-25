import { displayHost } from "@/lib/displayHost";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";

/**
 * Who may take an Organization's page, and when no person has to review it:
 * `grantAtOnce` is the whole answer, and every way in asks it. Client-safe
 * and pure.
 */

/**
 * Website domains where an address on the domain says nothing about who
 * speaks for one Organization: schools and governments give every student or
 * staff member an address, shared hosts give every customer a subdomain, and
 * anyone can open a shared mailbox.
 */
const REVIEW_ONLY_SUFFIXES = [
  ".edu",
  ".gov",
  ".mil",
  ".k12.ny.us",
  ".ny.us",
  ".github.io",
  ".wixsite.com",
  ".squarespace.com",
  ".wordpress.com",
  ".myshopify.com",
  ".webflow.io",
  ".vercel.app",
  ".netlify.app",
  ".carrd.co",
  ".godaddysites.com",
  ".weebly.com",
  ".blogspot.com",
  ".gmail.com",
  ".googlemail.com",
  ".yahoo.com",
  ".outlook.com",
  ".hotmail.com",
  ".live.com",
  ".msn.com",
  ".icloud.com",
  ".me.com",
  ".aol.com",
  ".proton.me",
  ".protonmail.com",
] as const;

/**
 * Whether a verified address on this domain takes the page with no person
 * reviewing it. Stricter than `recipientDomain`: the email must be on the
 * site's own domain or one of its subdomains (never a parent of it), and the
 * site must not be one whose addresses are always reviewed.
 */
export function grantsOnDomain(
  email: string,
  siteDomain: string | null,
): boolean {
  const domain = email.split("@").at(-1)?.trim().toLowerCase();
  const site = siteDomain?.trim().toLowerCase();
  if (!site || !domain || !domain.includes(".") || !site.includes(".")) {
    return false;
  }
  if (REVIEW_ONLY_SUFFIXES.some((suffix) => `.${site}`.endsWith(suffix))) {
    return false;
  }
  return domain === site || domain.endsWith(`.${site}`);
}

/** How someone with a verified email asks for a page. */
export type ClaimAsk =
  /** From the page, the email door or the claim form. */
  | {
      readonly from: "work-email";
      readonly email: string;
      readonly website: string | null;
      /** Keeping a page leads into its Team, which is in beta (`claimAdmitted`). */
      readonly admitted: boolean;
    }
  /** By answering a link we sent, which is granted whether or not they are in the beta. */
  | {
      readonly from: "reply-link";
      readonly email: string;
      readonly sentTo: string;
      readonly siteDomain: string | null;
    };

/** Who approves a claim with no person reviewing it, and why, as the record keeps it. */
export interface ClaimGrant {
  readonly reviewerId: string;
  readonly reason: string;
}

/** The grant this ask earns at once, or null when a person has to review it. */
export function grantAtOnce(ask: ClaimAsk): ClaimGrant | null {
  if (ask.from === "work-email") {
    return ask.admitted && grantsOnDomain(ask.email, displayHost(ask.website))
      ? {
          reviewerId: "work-email",
          reason: "A verified email on the organization's own website domain.",
        }
      : null;
  }
  return ask.email.trim().toLowerCase() === ask.sentTo &&
    grantsOnDomain(ask.email, ask.siteDomain)
    ? {
        reviewerId: "reply-link",
        reason:
          "Answered from the reply link sent to this verified address, on the organization's own website domain.",
      }
    : null;
}

/**
 * The domain whose addresses take this page at once, to say so on the page.
 * Null when we hold no website or its addresses are always reviewed.
 */
export function instantClaimDomain(website: string | null): string | null {
  const domain = displayHost(website);
  return domain && grantsOnDomain(`anyone@${domain}`, domain) ? domain : null;
}

/** Whether nobody keeps the page yet, so someone may still ask to. */
export const isClaimable = ({
  stewardship,
}: Pick<OrganizationRecordV1, "stewardship">): boolean =>
  stewardship === "unclaimed" || stewardship === "pending";
