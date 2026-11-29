import type { OrganizationIndexItem } from "./OrganizationIndex";
import { NO_PICTURES, type OrganizationPictures } from "./pictures";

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
 * earliest occurrence on or after it. The picture is the organization's own
 * mark, else the picture its next event's organizer published, else none.
 */
export function directoryItem(
  projection: OrganizationPublicProjectionV1,
  today: string,
  pictures: OrganizationPictures = NO_PICTURES,
): OrganizationIndexItem {
  let next: { event: (typeof projection.events)[number]; date: string } | null =
    null;
  for (const event of projection.events) {
    for (const date of event.occurrenceDates) {
      if (
        date >= today &&
        (next === null || date.localeCompare(next.date) < 0)
      ) {
        next = { event, date };
      }
    }
  }
  return {
    identityState: projection.organization.identityState,
    name: projection.organization.displayName,
    aliases: projection.organization.aliases,
    slug: projection.organization.slug,
    jobCount: projection.jobs.length,
    eventCount: projection.events.length,
    location: projection.observedLocations[0] ?? null,
    website: websiteHost(projection.organization.canonicalWebsite),
    nextEvent: next ? { name: next.event.name, date: next.date } : null,
    firstRole: projection.jobs[0]?.title ?? null,
    picture:
      pictures.mark(projection) ??
      (next ? pictures.event(next.event.href) : null),
    managed: projection.organization.stewardship === "stewarded",
  };
}
