import { shortEventDate } from "./eventPageMeta";
import type { RelatedEventLink } from "./relatedEvents";

import type { EndedEvent } from "@/events/endedEvent";
import { sourceKey } from "@/events/identity";
import { eventUpcomingDate } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import {
  listEventSeries,
  listSeriesSummaries,
  type PastEventEntry,
} from "@/events/series";
import { eventTopicPath, eventTopicsFor } from "@/events/topics";
import { eventPath } from "@/lib/pagePaths";

const HOST_LIMIT = 5;
const SERIES_LIMIT = 6;

export interface EndedEventLinks {
  /** Upcoming dates of the same program, soonest first. */
  readonly seriesDates: readonly RelatedEventLink[];
  /** The program's page, when it has upcoming dates. */
  readonly series: { readonly name: string; readonly path: string } | null;
  /** Other upcoming programs by the same host, soonest first. */
  readonly byHost: readonly RelatedEventLink[];
  /** The topic page its listing fits, when one does. */
  readonly topic: { readonly heading: string; readonly path: string } | null;
}

const hostKey = (host: string) => host.trim().toLowerCase();

/**
 * Where a person who landed on an ended event can go next: the same
 * program's coming dates, the host's other events, and the topic. All from
 * what is published now; nothing is predicted.
 */
export function endedEventLinks(
  ended: EndedEvent,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
): EndedEventLinks {
  const key = sourceKey(ended);
  const group = listEventSeries(events, today).find((candidate) =>
    candidate.sourceKeys.has(key),
  );
  const link = (event: PublishedEvent, date: string): RelatedEventLink => ({
    id: event.id,
    path: eventPath(event.id),
    name: event.name,
    date,
    dateLabel: shortEventDate(date, today),
  });
  const seriesDates = (group?.upcoming ?? [])
    .slice(0, SERIES_LIMIT)
    .map(({ event, date }) => link(event, date));
  const inProgram = new Set(group?.members.map((event) => event.id));
  const seen = new Set<string>();
  const byHost = events
    .filter(
      (event) =>
        hostKey(event.host) === hostKey(ended.host) && !inProgram.has(event.id),
    )
    .flatMap((event) => {
      const date = eventUpcomingDate(event, today);
      return date ? [{ event, date }] : [];
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.event.id.localeCompare(b.event.id),
    )
    .filter(({ event }) => {
      const program = `${hostKey(event.host)}|${event.name.trim().toLowerCase()}`;
      if (seen.has(program)) {
        return false;
      }
      seen.add(program);
      return true;
    })
    .slice(0, HOST_LIMIT)
    .map(({ event, date }) => link(event, date));
  // The program's page exists only once it lists two dates, one upcoming.
  const listed = group
    ? listSeriesSummaries(events, today, past).find(
        (summary) => summary.series.key === group.key,
      )
    : undefined;
  const topic = eventTopicsFor({
    name: ended.name,
    host: ended.host,
    type: "",
    audience: "",
  })[0];
  return {
    seriesDates,
    series: group && listed ? { name: group.name, path: listed.path } : null,
    byHost,
    topic: topic
      ? { heading: topic.heading, path: eventTopicPath(topic.slug) }
      : null,
  };
}
