import type { PublishedEvent } from "./schema";
import { eventTopicsFor } from "./topics";

import { matchesWords } from "@/lib/wordMatch";

export interface EventSearchQuery {
  /** Every word must start a word in the event's name, family, type, host, venue, audience, or place. */
  text: string | null;
  /** Inclusive ISO date window over occurrence dates. */
  from: string;
  to: string | null;
  /** Organizer, host, source owner, or event family text. */
  host: string | null;
  /** Event type text, such as "meetup" or "pitch competition". */
  type: string | null;
  /** Any of these topic slugs, by the rules the /events/topic pages use. */
  topics?: readonly string[] | null;
  offset: number;
  limit: number;
}

export interface EventSearchMatch {
  event: PublishedEvent;
  /** First occurrence inside the searched window. */
  nextDate: string;
}

export interface EventSearchResult {
  matches: EventSearchMatch[];
  totalMatching: number;
  nextOffset: number | null;
}

function textFields(event: PublishedEvent): string[] {
  return [
    event.name,
    event.eventFamily,
    event.type,
    event.host,
    event.venue,
    event.audience,
    event.organization.name,
    event.place?.label ?? "",
  ];
}

function hostFields(event: PublishedEvent): string[] {
  return [
    event.host,
    event.organization.name,
    event.source.ownerName,
    event.eventFamily,
  ];
}

/** Filters published events to a date window, soonest occurrence first. */
export function searchEvents(
  events: readonly PublishedEvent[],
  query: EventSearchQuery,
): EventSearchResult {
  const matches: EventSearchMatch[] = [];
  for (const event of events) {
    const nextDate = event.occurrenceDates.find(
      (date) => date >= query.from && (query.to === null || date <= query.to),
    );
    if (
      nextDate === undefined ||
      (query.text && !matchesWords(textFields(event), query.text)) ||
      (query.host && !matchesWords(hostFields(event), query.host)) ||
      (query.type && !matchesWords([event.type], query.type)) ||
      (query.topics?.length &&
        !eventTopicsFor(event).some(({ slug }) => query.topics?.includes(slug)))
    ) {
      continue;
    }
    matches.push({ event, nextDate });
  }
  matches.sort(
    (left, right) =>
      left.nextDate.localeCompare(right.nextDate) ||
      left.event.name.localeCompare(right.event.name),
  );
  const end = query.offset + query.limit;
  return {
    matches: matches.slice(query.offset, end),
    totalMatching: matches.length,
    nextOffset: end < matches.length ? end : null,
  };
}
