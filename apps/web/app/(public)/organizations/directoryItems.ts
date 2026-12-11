import type { OrganizationIndexItem } from "./OrganizationIndex";

import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import { organizationMark } from "@/organizations/marks";
import { nextOccurrence } from "@/organizations/summary";
import { todayIso } from "@/time/buffaloDate";

const DAY_MS = 24 * 60 * 60 * 1000;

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

/** The soonest upcoming date any of its events is listed for. */
function nextEventDate(
  projection: OrganizationPublicProjectionV1,
  today: string,
): string | null {
  let next: string | null = null;
  for (const event of projection.events) {
    const date = nextOccurrence(event);
    if (date && date >= today && (next === null || date < next)) {
      next = date;
    }
  }
  return next;
}

const OPENINGS_SHOWN = 3;

/**
 * A few of what it has open, by name: its roles, else its events. Each name
 * once, as its source wrote it, less markdown's bold stars ("**Repost**").
 */
function openingNames(projection: OrganizationPublicProjectionV1): string[] {
  const names = projection.jobs.length
    ? projection.jobs.map((job) => job.title)
    : projection.events.map((event) => event.name);
  return [
    ...new Set(
      names
        .map((name) => name.replace(/\*\*/gu, " ").replace(/\s+/gu, " ").trim())
        .filter(Boolean),
    ),
  ].slice(0, OPENINGS_SHOWN);
}

/** One directory row from a public projection: only what the projection says. */
export function directoryItem(
  projection: OrganizationPublicProjectionV1,
  now: Date = new Date(),
): OrganizationIndexItem {
  const confirmedAt = lastConfirmed(projection);
  return {
    identityState: projection.organization.identityState,
    name: projection.organization.displayName,
    aliases: projection.organization.aliases,
    slug: projection.organization.slug,
    jobCount: projection.jobs.length,
    eventCount: projection.events.length,
    location: listingPlaces(projection),
    openings: openingNames(projection),
    website: websiteHost(projection.organization.canonicalWebsite),
    confirmedAt,
    // Within a day is this run's read; older says so with its mark.
    fresh:
      confirmedAt !== null && now.getTime() - Date.parse(confirmedAt) < DAY_MS,
    nextEventDate: nextEventDate(projection, todayIso(now)),
    mark:
      organizationMark(
        projection.organization.displayName,
        projection.organization.aliases,
      )?.src ?? null,
  };
}

/**
 * The three numbers beside the directory's title, counted from the rows
 * it lists today: on record, hiring, hosting events.
 */
export function directoryFigures(
  items: readonly OrganizationIndexItem[],
): { readonly value: string; readonly label: string }[] {
  const count = (value: number) => value.toLocaleString("en-US");
  return [
    { value: count(items.length), label: "on record" },
    {
      value: count(items.filter((item) => item.jobCount > 0).length),
      label: "hiring",
    },
    {
      value: count(items.filter((item) => item.eventCount > 0).length),
      label: "hosting events",
    },
  ];
}
