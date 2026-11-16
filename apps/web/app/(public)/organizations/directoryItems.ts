import type { OrganizationIndexItem } from "./OrganizationIndex";

import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";

/** The website's host, as a person would type it ("43north.org"). */
export function websiteHost(website: string | null): string | null {
  if (!website) {
    return null;
  }
  try {
    return new URL(website).hostname.replace(/^www\./u, "") || null;
  } catch {
    return null;
  }
}

/**
 * One directory row from a public projection: only what the projection says.
 * `today` is a Buffalo calendar date (YYYY-MM-DD); the next event is the
 * earliest occurrence on or after it.
 */
export function directoryItem(
  projection: OrganizationPublicProjectionV1,
  today: string,
): OrganizationIndexItem {
  const nextEventDate =
    projection.events
      .flatMap((event) => event.occurrenceDates)
      .filter((date) => date >= today)
      .sort()[0] ?? null;
  return {
    identityState: projection.organization.identityState,
    name: projection.organization.displayName,
    aliases: projection.organization.aliases,
    slug: projection.organization.slug,
    jobCount: projection.jobs.length,
    eventCount: projection.events.length,
    location: projection.observedLocations[0] ?? null,
    website: websiteHost(projection.organization.canonicalWebsite),
    nextEventDate,
    managed: projection.organization.stewardship === "stewarded",
  };
}
