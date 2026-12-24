import { shortEventDate } from "./eventPageMeta";

import { eventUpcomingDate } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { eventVenueLabel } from "@/events/venues";
import { findKnownVenue, isVenueUnknown } from "@/events/venues";
import { eventPath } from "@/lib/pagePaths";

export interface RelatedEventLink {
  readonly id: string;
  readonly path: string;
  readonly name: string;
  readonly date: string;
  readonly dateLabel: string;
}

export interface RelatedEvents {
  /** Later dates of the same program, each on its own page. */
  readonly seriesDates: readonly RelatedEventLink[];
  /** Other upcoming programs at the same venue. */
  readonly atVenue: readonly RelatedEventLink[];
  /** Other upcoming programs by the same host. */
  readonly byHost: readonly RelatedEventLink[];
}

const SERIES_LIMIT = 6;
const LIST_LIMIT = 5;

/** One program: the same title from the same host, as the index counts it. */
function programKey(event: PublishedEvent): string {
  return `${event.host.trim().toLowerCase()}|${event.name.trim().toLowerCase()}`;
}

function venueKey(event: PublishedEvent): string | null {
  const label = eventVenueLabel(event.venue, event.name);
  if (!label || label === "Online" || isVenueUnknown(label)) {
    return null;
  }
  return (
    findKnownVenue(label, event.host)?.name ?? label.replace(/\s+/gu, " ")
  ).toLowerCase();
}

/**
 * Links from one event page to the program's next dates, other programs at
 * the venue, and other programs by the host, each soonest first. A program
 * appears once per list, at its next date.
 */
export function relatedEvents(
  event: PublishedEvent,
  events: readonly PublishedEvent[],
  today: string,
): RelatedEvents {
  const dated = events
    .filter((candidate) => candidate.id !== event.id)
    .flatMap((candidate) => {
      const date = eventUpcomingDate(candidate, today);
      return date ? [{ candidate, date }] : [];
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.candidate.name.localeCompare(b.candidate.name),
    );
  const link = ({
    candidate,
    date,
  }: {
    candidate: PublishedEvent;
    date: string;
  }): RelatedEventLink => ({
    id: candidate.id,
    path: eventPath(candidate.id),
    name: candidate.name,
    date,
    dateLabel: shortEventDate(date, today),
  });
  const program = programKey(event);
  const seriesDates = dated
    .filter(({ candidate }) => programKey(candidate) === program)
    .slice(0, SERIES_LIMIT)
    .map(link);

  const others = dated.filter(
    ({ candidate }) => programKey(candidate) !== program,
  );
  const firstPerProgram = (rows: typeof others) => {
    const seen = new Set<string>();
    return rows.filter(({ candidate }) => {
      const key = programKey(candidate);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  };
  const place = venueKey(event);
  const venueRows = place
    ? firstPerProgram(
        others.filter(({ candidate }) => venueKey(candidate) === place),
      ).slice(0, LIST_LIMIT)
    : [];
  const shown = new Set(
    venueRows.map(({ candidate }) => programKey(candidate)),
  );
  const byHost = firstPerProgram(
    others.filter(
      ({ candidate }) =>
        candidate.organization.id === event.organization.id &&
        !shown.has(programKey(candidate)),
    ),
  )
    .slice(0, LIST_LIMIT)
    .map(link);
  const atVenue = venueRows.map(link);
  return { seriesDates, atVenue, byHost };
}
