import type { OrganizationIndexItem } from "./OrganizationIndex";

import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import { organizationMark } from "@/organizations/marks";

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
 * Where its roles and events are listed, each place once ("Buffalo, NY;
 * Amherst, NY" labels split apart). Never a headquarters: the projection
 * holds only places its postings and events name.
 */
function listingPlaces(
  projection: OrganizationPublicProjectionV1,
): string | null {
  const places = [
    ...new Set(
      projection.observedLocations.flatMap((label) =>
        label
          .split(";")
          .map((name) => name.trim())
          .filter(Boolean),
      ),
    ),
  ];
  return places.length ? places.join(", ") : null;
}

/** The newest read of a source that answered; null when none has. */
function lastConfirmed(
  projection: OrganizationPublicProjectionV1,
): string | null {
  let newest: string | null = null;
  for (const source of projection.sources) {
    if (
      source.status !== "failed" &&
      Number.isFinite(Date.parse(source.observedAt)) &&
      (newest === null || Date.parse(source.observedAt) > Date.parse(newest))
    ) {
      newest = source.observedAt;
    }
  }
  return newest;
}

/** One directory row from a public projection: only what the projection says. */
export function directoryItem(
  projection: OrganizationPublicProjectionV1,
): OrganizationIndexItem {
  return {
    identityState: projection.organization.identityState,
    name: projection.organization.displayName,
    aliases: projection.organization.aliases,
    slug: projection.organization.slug,
    jobCount: projection.jobs.length,
    eventCount: projection.events.length,
    location: listingPlaces(projection),
    website: websiteHost(projection.organization.canonicalWebsite),
    confirmedAt: lastConfirmed(projection),
    mark:
      organizationMark(
        projection.organization.displayName,
        projection.organization.aliases,
      )?.src ?? null,
  };
}
