import { displayHost } from "@/lib/displayHost";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";

/**
 * Who may take an Organization's page, and when no person has to review it.
 * The page, the email door, the reply link and the claim route all ask here.
 * Client-safe and pure.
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

/** `grantsOnDomain`, for the website an Organization's record holds. */
export const claimsAtOnce = (
  email: string,
  canonicalWebsite: string | null,
): boolean => grantsOnDomain(email, displayHost(canonicalWebsite));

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
