import type { FundingProgram } from "./contracts";

import { listPublicOrganizationProjections } from "@/organizations/capabilities";

/**
 * Which Organization runs a program, by one key both records state: the
 * organizer's address in the catalog and the Organization's own website.
 * They link only when the two are the same address, path included, so a
 * county site that hosts several agencies never hands one agency's programs
 * to another. Names are never compared.
 */

/** An address as a key: host without www, lowercased, path without a trailing slash. */
export function siteKey(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./u, "").toLowerCase();
    const path = parsed.pathname.replace(/\/+$/u, "").toLowerCase();
    return host ? `${host}${path}` : null;
  } catch {
    return null;
  }
}

/** The open programs an Organization runs, by its website. */
export function programsRunBy(
  website: string | null,
  programs: readonly FundingProgram[],
): FundingProgram[] {
  const key = siteKey(website);
  return key
    ? programs.filter((program) => siteKey(program.organizer.url) === key)
    : [];
}

interface OrganizationWithWebsite {
  readonly organization: {
    readonly slug: string;
    readonly canonicalWebsite: string | null;
  };
}

/**
 * The one Organization at the organizer's address; null when none is, or when
 * more than one is and we can't say which.
 */
export function organizerOrganization<
  Organization extends OrganizationWithWebsite,
>(
  program: Pick<FundingProgram, "organizer">,
  organizations: readonly Organization[],
): Organization | null {
  const key = siteKey(program.organizer.url);
  if (!key) {
    return null;
  }
  const matches = organizations.filter(
    (entry) => siteKey(entry.organization.canonicalWebsite) === key,
  );
  return matches.length === 1 ? matches[0]! : null;
}

/**
 * Our page for the Organization that runs a program, when exactly one public
 * Organization's website is the organizer's address. A failed read leaves
 * only the official link.
 */
export async function organizerPage(
  program: Pick<FundingProgram, "organizer">,
  readOrganizations: () => Promise<
    readonly OrganizationWithWebsite[]
  > = listPublicOrganizationProjections,
): Promise<{ readonly slug: string; readonly href: string } | null> {
  try {
    const match = organizerOrganization(program, await readOrganizations());
    return match
      ? {
          slug: match.organization.slug,
          href: `/organizations/${encodeURIComponent(match.organization.slug)}`,
        }
      : null;
  } catch (error) {
    console.error(
      "[funding] organization read failed; organizer links off-site only",
      error instanceof Error ? error.name : "UnknownError",
    );
    return null;
  }
}
