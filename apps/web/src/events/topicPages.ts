import { eventVenueLabel } from "./eventStructuredData";
import { eventPath, getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  EVENT_TOPICS,
  MIN_INDEXABLE_TOPIC_EVENTS,
  eventTimeLabel,
  eventTopicPath,
  eventTopicsFor,
  groupByWeek,
  newestCheckedAt,
  nextSevenDays,
  thisWeekEvents,
  topicHosts,
  upcomingTopicEvents,
  type DatedTopicEvent,
  type EventTopic,
  type EventTopicSlug,
  type WeekBucket,
} from "./topics";

import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/** Resolves an event's host organization to its public page slug. */
export type HostSlugLookup = (organizationId: string) => string | null;

export interface TopicLink {
  readonly slug: EventTopicSlug;
  readonly label: string;
  /** Full noun phrase for standalone links: "Startup & founder events". */
  readonly heading: string;
  readonly path: string;
}

export interface EventListRow {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly date: string;
  readonly dateLabel: string;
  readonly timeLabel: string | null;
  readonly venue: string | null;
  readonly host: string;
  readonly hostPath: string | null;
  readonly topics: readonly TopicLink[];
}

export interface EventListGroup {
  readonly id: string;
  readonly label: string;
  readonly rows: readonly EventListRow[];
}

export interface HostLink {
  readonly name: string;
  readonly path: string | null;
  readonly eventCount: number;
}

export function topicLink(topic: EventTopic): TopicLink {
  return {
    slug: topic.slug,
    label: topic.label,
    heading: topic.heading,
    path: eventTopicPath(topic.slug),
  };
}

function organizationPath(slug: string): string {
  return `/organizations/${encodeURIComponent(slug)}`;
}

function toRow(
  { event, date }: DatedTopicEvent,
  hostSlug: HostSlugLookup,
): EventListRow {
  const slug = hostSlug(event.organization.id);
  return {
    id: event.id,
    name: event.name,
    path: eventPath(event),
    date,
    dateLabel: formatBuffaloDate(date, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: undefined,
    }),
    timeLabel: eventTimeLabel(event.dateOrCadence, date),
    venue: eventVenueLabel(event.venue, event.name),
    host: event.host,
    hostPath: slug ? organizationPath(slug) : null,
    topics: eventTopicsFor(event).map(topicLink),
  };
}

export interface TopicPageModel {
  readonly topic: EventTopic;
  readonly count: number;
  readonly indexable: boolean;
  readonly title: string;
  readonly description: string;
  readonly groups: readonly EventListGroup[];
  readonly hosts: readonly HostLink[];
  readonly lastModified: string | undefined;
  /** Every listed event's page, in order, for the ItemList. */
  readonly rows: readonly EventListRow[];
}

export function topicPageTitle(topic: EventTopic, count: number): string {
  return pageTitle(
    count > 0 ? `${topic.searchTitle}: ${count} upcoming` : topic.searchTitle,
  );
}

export function topicPageDescription(topic: EventTopic, count: number): string {
  const lead =
    count > 0
      ? `${topic.heading} in Buffalo and WNY: ${count} upcoming, by week`
      : `${topic.heading} in Buffalo and WNY`;
  return metaDescription(
    `${lead}, with dates, times, venues, and hosts. ${topic.summary}`,
  );
}

export function buildTopicPage(
  topic: EventTopic,
  events: readonly PublishedEvent[],
  today: string,
  hostSlug: HostSlugLookup,
): TopicPageModel {
  const dated = upcomingTopicEvents(topic, events, today);
  const rows = dated.map((entry) => toRow(entry, hostSlug));
  const groups = groupByWeek(dated, today).map(
    (group: {
      bucket: WeekBucket;
      label: string;
      rows: DatedTopicEvent[];
    }) => ({
      id: group.bucket,
      label: group.label,
      rows: group.rows.map((entry) => toRow(entry, hostSlug)),
    }),
  );
  return {
    topic,
    count: dated.length,
    indexable: dated.length >= MIN_INDEXABLE_TOPIC_EVENTS,
    title: topicPageTitle(topic, dated.length),
    description: topicPageDescription(topic, dated.length),
    groups,
    hosts: topicHosts(dated).map((host) => {
      const slug = hostSlug(host.organizationId);
      return {
        name: host.name,
        path: slug ? organizationPath(slug) : null,
        eventCount: host.eventCount,
      };
    }),
    lastModified: newestCheckedAt(dated),
    rows,
  };
}

function shortDay(date: string): { month: string; day: string } {
  return {
    month: formatBuffaloDate(date, {
      month: "short",
      day: undefined,
      year: undefined,
    }),
    day: formatBuffaloDate(date, { month: undefined, year: undefined }),
  };
}

/** "Oct 19–25", or "Oct 26–Nov 1" when the week crosses a month. */
export function weekRangeLabel(today: string): string {
  const { start, end } = nextSevenDays(today);
  const from = shortDay(start);
  const to = shortDay(end);
  return from.month === to.month
    ? `${from.month} ${from.day}–${to.day}`
    : `${from.month} ${from.day}–${to.month} ${to.day}`;
}

export interface ThisWeekPageModel {
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  readonly count: number;
  readonly indexable: boolean;
  readonly range: { start: string; end: string };
  readonly groups: readonly EventListGroup[];
  readonly topics: readonly (TopicLink & { count: number })[];
  readonly rows: readonly EventListRow[];
  readonly lastModified: string | undefined;
}

export function buildThisWeekPage(
  events: readonly PublishedEvent[],
  today: string,
  hostSlug: HostSlugLookup,
): ThisWeekPageModel {
  const dated = thisWeekEvents(events, today);
  const rows = dated.map((entry) => toRow(entry, hostSlug));
  const days = [...new Set(rows.map((row) => row.date))];
  const heading = `Things to Do in Buffalo This Week: ${weekRangeLabel(today)}`;
  return {
    title: pageTitle(heading),
    heading,
    description: metaDescription(
      dated.length > 0
        ? `${dated.length} public events in Buffalo and WNY this week: concerts, shows, museum and library programs, family events, meetups, and more, with times, venues, and hosts.`
        : "Public events in Buffalo and WNY this week: concerts, shows, museum and library programs, family events, meetups, and more, with times, venues, and hosts.",
    ),
    count: dated.length,
    indexable: dated.length >= MIN_INDEXABLE_TOPIC_EVENTS,
    range: nextSevenDays(today),
    groups: days.map((date) => ({
      id: date,
      label: formatBuffaloDate(date, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: undefined,
      }),
      rows: rows.filter((row) => row.date === date),
    })),
    topics: EVENT_TOPICS.map((topic) => ({
      ...topicLink(topic),
      count: dated.filter(({ event }) => topic.matches(event)).length,
    })),
    rows,
    lastModified: newestCheckedAt(dated),
  };
}

export interface TopicSummary extends TopicLink {
  readonly count: number;
  readonly indexable: boolean;
  readonly lastModified: string | undefined;
}

/** Every topic with its upcoming count, for the hub, footer, and sitemap. */
export function summarizeTopics(
  events: readonly PublishedEvent[],
  today: string,
): TopicSummary[] {
  return EVENT_TOPICS.map((topic) => {
    const dated = upcomingTopicEvents(topic, events, today);
    return {
      ...topicLink(topic),
      count: dated.length,
      indexable: dated.length >= MIN_INDEXABLE_TOPIC_EVENTS,
      lastModified: newestCheckedAt(dated),
    };
  });
}

/**
 * The topic and week pages a sitemap should list: only those with enough
 * upcoming events to be indexable, each dated by its newest source read.
 */
export function indexableEventListPages(
  events: readonly PublishedEvent[] = getPublicEvents(),
  today = todayIso(),
): { path: string; lastModified: string | undefined }[] {
  const week = summarizeThisWeek(events, today);
  return [
    ...(week.indexable
      ? [{ path: "/events/this-week", lastModified: week.lastModified }]
      : []),
    ...summarizeTopics(events, today)
      .filter((topic) => topic.indexable)
      .map((topic) => ({ path: topic.path, lastModified: topic.lastModified })),
  ];
}

/** Whether /events/this-week has enough events to index, and its freshness. */
export function summarizeThisWeek(
  events: readonly PublishedEvent[],
  today: string,
): { count: number; indexable: boolean; lastModified: string | undefined } {
  const dated = thisWeekEvents(events, today);
  return {
    count: dated.length,
    indexable: dated.length >= MIN_INDEXABLE_TOPIC_EVENTS,
    lastModified: newestCheckedAt(dated),
  };
}
