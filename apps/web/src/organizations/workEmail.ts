import type { OrganizationRecordV1 } from "./contracts";
import { grantsOnDomain, websiteDomain } from "./employerRead";

import { EMPLOYER_WEBSITES } from "@/data/employerWebsites";

/**
 * Whether a verified work email proves someone works at an Organization, so
 * its page is theirs without a person reviewing it.
 */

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

const REVIEWED = new Map<string, readonly string[]>(
  Object.entries(EMPLOYER_WEBSITES),
);

type NamedOrganization = Pick<
  OrganizationRecordV1,
  "displayName" | "canonicalWebsite"
>;

/**
 * The domains where a work email takes the page at once: the website its team set, else the ones
 * we reviewed under its exact name. Aliases don't count: two employers can
 * share a short one.
 */
export function organizationDomains(
  organization: NamedOrganization,
): readonly string[] {
  const own = websiteDomain(organization.canonicalWebsite);
  const sites = own ? [own] : (REVIEWED.get(organization.displayName) ?? []);
  // A school's or a site builder's domain names no one employer.
  return sites.filter((site) => grantsOnDomain(`anyone@${site}`, site));
}

/** Whether this verified address may take the page without a person reviewing it. */
export function claimsAtOnce(
  email: string,
  organization: NamedOrganization,
): boolean {
  const domain = email.split("@").at(-1)?.trim().toLowerCase() ?? "";
  return (
    !SHARED_MAILBOXES.has(domain) &&
    organizationDomains(organization).some((site) =>
      grantsOnDomain(email, site),
    )
  );
}
