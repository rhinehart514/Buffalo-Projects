import type { PublishedEvent } from "./schema";

export interface EventSearchQuery {
  /** Every word must appear in the event's name, family, type, host, venue, audience, or place. */
  text: string | null;
  /** Inclusive ISO date window over occurrence dates. */
  from: string;
  to: string | null;
  /** Organizer, host, source owner, or event family text. */
  host: string | null;
  /** Event type text, such as "meetup" or "pitch competition". */
  type: string | null;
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

function normalize(value: string): string {
  return value.toLocaleLowerCase("en-US").replace(/\s+/g, " ").trim();
}

function includesText(fields: readonly string[], needle: string): boolean {
  const value = normalize(needle);
  return fields.some((field) => normalize(field).includes(value));
}

function matchesText(event: PublishedEvent, text: string): boolean {
  const haystack = normalize(
    [
      event.name,
      event.eventFamily,
      event.type,
      event.host,
      event.venue,
      event.audience,
      event.organization.name,
      event.place?.label ?? "",
    ].join(" "),
  );
  return normalize(text)
    .split(" ")
    .every((word) => haystack.includes(word));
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
      (query.text && !matchesText(event, query.text)) ||
      (query.host &&
        !includesText(
          [
            event.host,
            event.organization.name,
            event.source.ownerName,
            event.eventFamily,
          ],
          query.host,
        )) ||
      (query.type && !includesText([event.type], query.type))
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
