import { venueAddress } from "./eventStructuredData";
import { eventUpcomingDate } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import type { DatedTopicEvent } from "./topics";
import { findKnownVenue } from "./venues";

import { slugify } from "@/jobs/jobSlugs";

/**
 * Venue pages: one per place with enough upcoming events that someone would
 * search for what's on there ("events at Shea's", "Central Library events").
 * A venue in the known-venue table (official addresses, cited) is grouped and
 * named by that entry: "Kenmore Branch" and "Kenmore Branch Library" are one
 * "Kenmore Library". Any other venue is the first part of the published place
 * label, so "Kleinhans Music Hall, 3 Symphony Circle, Buffalo, NY 14201" and a
 * bare "Kleinhans Music Hall" from another source are one venue.
 */

/** Indexed, and linked from other pages, at this many upcoming events. */
export const MIN_INDEXABLE_VENUE_EVENTS = 5;

/** Labels that name no place a searcher could go to. */
const NOT_A_VENUE =
  /^(?:offsite|off-site|online|virtual\b.*|tba|tbd|various locations?|see (?:event )?details?|lobby)$/iu;

export interface EventVenue {
  readonly slug: string;
  readonly name: string;
  /** Street address the sources gave, or null when none did. */
  readonly address: string | null;
  /** One row per event: its next date. */
  readonly upcoming: readonly DatedTopicEvent[];
}

/** "Shea's 710" from "Shea's 710, Buffalo, NY". */
export function venueName(label: string): string {
  return label.split(",")[0]!.replace(/\s+/g, " ").trim();
}

export function venueSlug(label: string): string {
  return slugify(venueName(label));
}

export function venuePath(slug: string): string {
  return `/events/venue/${encodeURIComponent(slug)}`;
}

/** The street address a label states: "646 Main St, Buffalo, NY 14202". */
export function venueStreetAddress(label: string): string | null {
  const address = venueAddress(label);
  if (!address.streetAddress) {
    return null;
  }
  const line = [address.streetAddress, address.addressLocality]
    .filter(Boolean)
    .join(", ");
  return `${line}, NY${address.postalCode ? ` ${address.postalCode}` : ""}`;
}

function placeLabel(event: PublishedEvent): string | null {
  const label = event.place?.label.trim();
  if (!label) {
    return null;
  }
  const name = venueName(label);
  return name && !NOT_A_VENUE.test(name) && slugify(name) ? label : null;
}

/** The venue an event is at: its page slug, name, and stated address. */
export function eventVenue(
  event: PublishedEvent,
): { slug: string; name: string; address: string | null } | null {
  const label = placeLabel(event);
  if (!label) {
    return null;
  }
  const known = findKnownVenue(label, event.host);
  if (known) {
    return {
      slug: slugify(known.shortName),
      name: known.shortName,
      address: `${known.streetAddress}, ${known.addressLocality}, NY ${known.postalCode}`,
    };
  }
  return {
    slug: venueSlug(label),
    name: venueName(label),
    address: venueStreetAddress(label),
  };
}

function mostCommon(values: readonly string[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return (
    [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0]?.[0] ?? null
  );
}

const cache = new WeakMap<
  readonly PublishedEvent[],
  { today: string; venues: EventVenue[] }
>();

/** Every venue with an upcoming event, busiest first. */
export function listEventVenues(
  events: readonly PublishedEvent[],
  today: string,
): EventVenue[] {
  const cached = cache.get(events);
  if (cached?.today === today) {
    return cached.venues;
  }
  const groups = new Map<
    string,
    { names: string[]; addresses: string[]; rows: DatedTopicEvent[] }
  >();
  for (const event of events) {
    const venue = eventVenue(event);
    const date = eventUpcomingDate(event, today);
    if (!venue || !date) {
      continue;
    }
    const group = groups.get(venue.slug) ?? {
      names: [],
      addresses: [],
      rows: [],
    };
    group.names.push(venue.name);
    if (venue.address) {
      group.addresses.push(venue.address);
    }
    group.rows.push({ event, date: date < today ? today : date });
    groups.set(venue.slug, group);
  }
  const venues = [...groups.entries()]
    .map(([slug, { names, addresses, rows }]) => ({
      slug,
      name: mostCommon(names)!,
      address: mostCommon(addresses),
      upcoming: rows.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.event.name.localeCompare(b.event.name) ||
          a.event.id.localeCompare(b.event.id),
      ),
    }))
    .sort(
      (a, b) =>
        b.upcoming.length - a.upcoming.length || a.name.localeCompare(b.name),
    );
  cache.set(events, { today, venues });
  return venues;
}

export function isIndexableVenue(venue: EventVenue): boolean {
  return venue.upcoming.length >= MIN_INDEXABLE_VENUE_EVENTS;
}

export function findVenue(
  slug: string,
  events: readonly PublishedEvent[],
  today: string,
): EventVenue | null {
  return (
    listEventVenues(events, today).find((venue) => venue.slug === slug) ?? null
  );
}

/** The venue page an event links to, only when that page is indexable. */
export function venueForEvent(
  event: PublishedEvent,
  events: readonly PublishedEvent[],
  today: string,
): EventVenue | null {
  const place = eventVenue(event);
  if (!place) {
    return null;
  }
  const venue = findVenue(place.slug, events, today);
  return venue && isIndexableVenue(venue) ? venue : null;
}
