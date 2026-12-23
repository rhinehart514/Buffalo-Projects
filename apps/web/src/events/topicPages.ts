import { historySentence, hostHistory } from "./hostHistory";
import { eventPath, getPublicEvents } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  MIN_INDEXABLE_SERIES_UPCOMING,
  type PastEventEntry,
  listEventSeries,
  seriesPath,
} from "./series";
import {
  EVENT_TOPICS,
  MIN_INDEXABLE_TOPIC_EVENTS,
  eventTimeLabel,
  eventTopicPath,
  eventTopicsFor,
  groupByWeek,
  newestCheckedAt,
  newestFirstSeen,
  topicHosts,
  upcomingTopicEvents,
  weekBucket,
  type DatedTopicEvent,
  type EventTopic,
  type EventTopicSlug,
  type WeekBucket,
} from "./topics";
import { isIndexableVenue, listEventVenues, venuePath } from "./venuePages";
import { eventVenueLabel } from "./venues";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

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
  /** Free or paid only when the source said so; null when it was silent. */
  readonly admission: "free" | "paid" | null;
  /**
   * The organizer's page: their ticket link when published, else the event
   * page. Null for an event hosted here, with no page elsewhere.
   */
  readonly organizerUrl: string | null;
  /** Where the listing was read, as a host name ("eventbrite.com"); null if unreadable. */
  readonly source: string | null;
}

/**
 * Where a person registers: the ticket link the source published, else the
 * organizer's event page. Null for an event hosted here, whose only page is ours.
 */
export function eventOrganizerUrl(
  event: Pick<PublishedEvent, "sourceUrl" | "ticketUrl">,
): string | null {
  return (
    event.ticketUrl ??
    (event.sourceUrl.startsWith(`${PUBLIC_SITE_URL}/`) ? null : event.sourceUrl)
  );
}

/** "buffalo.edu" from a URL, as a person would type it. */
export function hostName(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./u, "") || null;
  } catch {
    return null;
  }
}

export interface EventListGroup {
  readonly id: string;
  readonly label: string;
  readonly rows: readonly EventListRow[];
  /**
   * Set when every row falls on one day: the heading says the day, so the
   * rows don't, and the jump strip names it short ("Tue, Dec 15").
   */
  readonly day?: { readonly jumpLabel: string };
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

export function organizationPath(slug: string): string {
  return `/organizations/${encodeURIComponent(slug)}`;
}

export function toRow(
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
    admission: event.admission ?? null,
    organizerUrl: eventOrganizerUrl(event),
    source: hostName(event.source.canonicalUrl),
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
  /** Recurring programs and venues in this topic that have their own page. */
  readonly series: readonly IndexLink[];
  readonly venues: readonly IndexLink[];
  /** Questions a searcher asks about this topic, answered from listed and past dates only. */
  readonly answers: readonly TopicAnswer[];
}

export interface TopicAnswer {
  readonly question: string;
  readonly answer: string;
}

export interface IndexLink {
  readonly name: string;
  readonly path: string;
  /** Upcoming dates (series) or events (venue) in this topic. */
  readonly count: number;
}

const TOPIC_HUB_LINKS = 12;

/**
 * Series with enough upcoming dates to be indexed on their own, and indexable
 * venues, that hold this topic's events: the lasting pages a topic links to.
 */
export function topicHubLinks(
  topic: { readonly matches: (event: PublishedEvent) => boolean },
  events: readonly PublishedEvent[],
  today: string,
): { series: IndexLink[]; venues: IndexLink[] } {
  const byCount = (a: IndexLink, b: IndexLink) =>
    b.count - a.count || a.name.localeCompare(b.name);
  const series = listEventSeries(events, today)
    .filter(
      (group) =>
        group.upcoming.length >= MIN_INDEXABLE_SERIES_UPCOMING &&
        topic.matches(group.members[0]!),
    )
    .map((group) => ({
      name: group.name,
      path: seriesPath(group.slug),
      count: group.upcoming.length,
    }))
    .sort(byCount)
    .slice(0, TOPIC_HUB_LINKS);
  const venues = listEventVenues(events, today)
    .filter(isIndexableVenue)
    .map((venue) => ({
      name: venue.name,
      path: venuePath(venue.slug),
      count: venue.upcoming.filter(({ event }) => topic.matches(event)).length,
    }))
    .filter((venue) => venue.count > 0)
    .sort(byCount)
    .slice(0, TOPIC_HUB_LINKS);
  return { series, venues };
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
  past: readonly PastEventEntry[] = [],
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
    ...topicHubLinks(topic, events, today),
    answers: topicAnswers(topic, dated, events, today, past),
  };
}

const ANSWER_EVENTS = 3;
const ANSWER_HOSTS = 5;
const JOB_FAIR = /\b(?:job|career|hiring) fairs?\b/iu;

function listSentence(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  return `${items.slice(0, -1).join("; ")}; and ${items.at(-1)}`;
}

function shortDate(date: string): string {
  return formatBuffaloDate(date, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: undefined,
  });
}

function longDate(date: string): string {
  return formatBuffaloDate(date, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * The questions people ask an assistant about a kind of event in Buffalo,
 * answered only from the dates hosts listed and the past dates on record.
 * Nothing is estimated: a host's record is stated only when it has past dates.
 */
export function topicAnswers(
  topic: EventTopic,
  dated: readonly DatedTopicEvent[],
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
): TopicAnswer[] {
  if (dated.length === 0) {
    return [];
  }
  // "Tech & AI events" reads "tech & AI events"; "UB events" keeps its capitals.
  const noun = /^.[a-z]/u.test(topic.heading)
    ? topic.heading.charAt(0).toLowerCase() + topic.heading.slice(1)
    : topic.heading;
  const where = "in Buffalo and Western New York";
  const answers: TopicAnswer[] = [];

  if (topic.slug === "careers") {
    const fairs = dated.filter(({ event }) => JOB_FAIR.test(event.name));
    if (fairs.length > 0) {
      answers.push({
        question: "When is the next job fair in Buffalo?",
        answer: `${fairs
          .slice(0, ANSWER_EVENTS)
          .map(({ event, date }) => {
            const time = eventTimeLabel(event.dateOrCadence, date);
            const venue = eventVenueLabel(event.venue, event.name);
            return `${event.name}: ${longDate(date)}${time ? `, ${time}` : ""}${venue ? `, at ${venue}` : ""} (${event.host})`;
          })
          .join("; ")}. Check with the host before you go.`,
      });
    }
  }

  const thisWeek = dated.filter(
    ({ date }) => weekBucket(date, today) === "this-week",
  );
  const named = (rows: readonly DatedTopicEvent[]) =>
    rows
      .slice(0, ANSWER_EVENTS)
      .map(
        ({ event, date }) =>
          `${event.name} (${event.host}, ${shortDate(date)})`,
      );
  const later = dated.length - thisWeek.length;
  answers.push({
    question: `What ${noun} are on ${where} this week?`,
    answer:
      thisWeek.length > 0
        ? `${thisWeek.length} this week: ${listSentence(named(thisWeek))}.${later > 0 ? ` ${later} more ${later === 1 ? "is" : "are"} listed after this week.` : ""}`
        : `None are listed this week. The next: ${listSentence(named(dated))}.`,
  });

  const hosts = new Map<string, number>();
  for (const { event } of dated) {
    hosts.set(event.host, (hosts.get(event.host) ?? 0) + 1);
  }
  const hostLines = [...hosts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, ANSWER_HOSTS)
    .map(([host, count]) => {
      const record = hostHistory(host, events, today, past);
      // "12 past events on record since March 2026." without its "Next on" line.
      const history = record
        ? historySentence(record, "event", today)
            ?.split(". ")[0]
            ?.replace(/\.$/u, "")
        : null;
      return history
        ? `${host}: ${count} upcoming (across all its events, ${history})`
        : `${host}: ${count} upcoming`;
    });
  answers.push({
    question: `Who hosts ${noun} ${where}?`,
    answer: `${hosts.size === 1 ? "One host has" : `${hosts.size} hosts have`} dates listed now. ${listSentence(hostLines)}.`,
  });

  const free = dated.filter(({ event }) => event.admission === "free").length;
  const paid = dated.filter(({ event }) => event.admission === "paid").length;
  const silent = dated.length - free - paid;
  answers.push({
    question: `Are ${noun} ${where} free?`,
    answer:
      free + paid === 0
        ? `None of the ${dated.length} upcoming states free admission or a price. Check with the host before you go.`
        : `Of ${dated.length} upcoming, ${free} ${free === 1 ? "lists" : "list"} free admission and ${paid} ${paid === 1 ? "lists" : "list"} a price; ${silent} ${silent === 1 ? "doesn't" : "don't"} say. Check with the host before you go.`,
  });

  answers.push({
    question: `How can I keep up with new ${noun} ${where}?`,
    answer: `This list is rebuilt from each host's own calendar every day. Subscribe to its calendar feed at ${PUBLIC_SITE_URL}/events/calendar.ics?topic=${topic.slug} and new dates appear in your calendar app.`,
  });
  return answers;
}

export interface TopicSummary extends TopicLink {
  readonly count: number;
  readonly indexable: boolean;
  readonly lastModified: string | undefined;
}

export function summarizeTopics(
  events: readonly PublishedEvent[],
  today: string,
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): TopicSummary[] {
  return EVENT_TOPICS.map((topic) => {
    const dated = upcomingTopicEvents(topic, events, today);
    return {
      ...topicLink(topic),
      count: dated.length,
      indexable: dated.length >= MIN_INDEXABLE_TOPIC_EVENTS,
      lastModified: newestFirstSeen(dated, firstSeenAt),
    };
  });
}

/**
 * The topic pages a sitemap should list: only those with enough upcoming
 * events to be indexable, each dated by its newest listing's first appearance.
 */
export function indexableEventListPages(
  events: readonly PublishedEvent[] = getPublicEvents(),
  today = todayIso(),
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): { path: string; lastModified: string | undefined }[] {
  return summarizeTopics(events, today, firstSeenAt)
    .filter((topic) => topic.indexable)
    .map((topic) => ({ path: topic.path, lastModified: topic.lastModified }));
}
