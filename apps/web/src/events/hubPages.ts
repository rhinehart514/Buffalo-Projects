import { eventStructuredData } from "./eventStructuredData";
import { historySentence, seriesHistory } from "./hostHistory";
import { eventUpcomingDate } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  MIN_INDEXABLE_SERIES_UPCOMING,
  listEventSeries,
  seriesPath,
  summarizeSeries,
  type EventSeriesGroup,
  type PastEventEntry,
  type SeriesSummary,
} from "./series";
import {
  organizationPath,
  toRow,
  type EventListGroup,
  type EventListRow,
  type HostLink,
  type HostSlugLookup,
} from "./topicPages";
import {
  MIN_INDEXABLE_TOPIC_EVENTS,
  eventTimeLabel,
  groupByWeek,
  newestCheckedAt,
  topicHosts,
  type DatedTopicEvent,
} from "./topics";
import {
  eventVenue,
  isIndexableVenue,
  listEventVenues,
  venuePath,
  type EventVenue,
} from "./venuePages";
import { eventVenueLabel } from "./venues";

import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { TITLE_LIMIT, metaDescription, pageTitle } from "@/lib/searchSnippet";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
import { addDays } from "@/time/buffaloDate";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** A question a searcher asks, answered from the listings on the page. */
export interface EventAnswer {
  readonly question: string;
  readonly answer: string;
}

export interface PlaceLink {
  readonly name: string;
  readonly address: string | null;
  /** The venue page, when it is indexable. */
  readonly path: string | null;
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function listOf(names: readonly string[]): string {
  if (names.length < 2) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function longDay(date: string): string {
  return formatBuffaloDate(date, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: undefined,
  });
}

function shortDate(date: string): string {
  return formatBuffaloDate(date, {
    month: "short",
    day: "numeric",
    year: undefined,
  });
}

/** "Oct 31–Nov 2", or "Nov 7–9" within one month. */
export function dateRangeLabel(start: string, end: string): string {
  if (start === end) {
    return shortDate(start);
  }
  const from = shortDate(start);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return sameMonth
    ? `${from}–${formatBuffaloDate(end, { month: undefined, year: undefined })}`
    : `${from}–${shortDate(end)}`;
}

function firstFitting(candidates: readonly string[]): string {
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    candidates.at(-1)!
  );
}

/** Rows with one entry per date; an event with several dates repeats. */
function datedRows(
  rows: readonly DatedTopicEvent[],
  hostSlug: HostSlugLookup,
): EventListRow[] {
  return rows.map((entry) => ({
    ...toRow(entry, hostSlug),
    id: `${entry.event.id}:${entry.date}`,
  }));
}

function weekGroups(
  rows: readonly DatedTopicEvent[],
  today: string,
  hostSlug: HostSlugLookup,
): EventListGroup[] {
  return groupByWeek(rows, today).map((group) => ({
    id: group.bucket,
    label: group.label,
    rows: datedRows(group.rows, hostSlug),
  }));
}

function hostLinks(
  rows: readonly DatedTopicEvent[],
  hostSlug: HostSlugLookup,
): HostLink[] {
  return topicHosts(rows).map((host) => {
    const slug = hostSlug(host.organizationId);
    return {
      name: host.name,
      path: slug ? organizationPath(slug) : null,
      eventCount: host.eventCount,
    };
  });
}

/** What the event is, in the host's words when the source gave any. */
function eventDescription(event: PublishedEvent): string {
  const stated = event.description;
  return stated?.trim()
    ? stated.trim()
    : `${event.type} for ${event.audience}, hosted by ${event.host}.`;
}

/**
 * Event JSON-LD for one dated occurrence, pointing at that event's own page,
 * so a list page describes the same Event entity its detail page does.
 */
export function occurrenceJsonLd(
  event: PublishedEvent,
  date: string,
  hostSlug: HostSlugLookup,
) {
  const slug = hostSlug(event.organization.id);
  return eventStructuredData({
    pageUrl: `${SITE_URL}/events/${event.id}`,
    name: event.name,
    description: eventDescription(event),
    venue: eventVenueLabel(event.venue, event.name) ?? "",
    type: event.type,
    audience: event.audience,
    dateOrCadence: event.dateOrCadence,
    upcomingDate: date,
    registrationUrl: event.sourceUrl,
    imageUrl: event.imagePath ? `${SITE_URL}${event.imagePath}` : null,
    admission: event.admission,
    organizer: slug
      ? {
          "@id": organizationEntityId(slug),
          name: event.organization.name,
          url: organizationPageUrl(slug),
        }
      : { name: event.host, url: event.sourceUrl },
  });
}

/** schema.org FAQPage repeating the answers the page shows. */
export function answersJsonLd(answers: readonly EventAnswer[], url: string) {
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    url,
    mainEntity: answers.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
}

function placesOf(
  events: readonly PublishedEvent[],
  venues: readonly EventVenue[],
): PlaceLink[] {
  const seen = new Map<string, PlaceLink>();
  for (const event of events) {
    const place = eventVenue(event);
    const name = place?.name ?? eventVenueLabel(event.venue, event.name);
    if (!name || seen.has(name)) {
      continue;
    }
    const venue = place
      ? venues.find((candidate) => candidate.slug === place.slug)
      : undefined;
    seen.set(name, {
      name,
      address: venue?.address ?? place?.address ?? null,
      path: venue && isIndexableVenue(venue) ? venuePath(venue.slug) : null,
    });
  }
  return [...seen.values()];
}

export interface SeriesPageModel {
  readonly summary: SeriesSummary;
  readonly series: EventSeriesGroup;
  readonly path: string;
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  /** "Workshop for adults", from the listings' own type and audience. */
  readonly about: string;
  readonly hostName: string;
  readonly hostPath: string | null;
  readonly places: readonly PlaceLink[];
  readonly nextDate: string | null;
  /** Past dates on record, from observed listings only; null with none. */
  readonly record: string | null;
  readonly groups: readonly EventListGroup[];
  readonly rows: readonly EventListRow[];
  readonly answers: readonly EventAnswer[];
  /** Event JSON-LD for the next upcoming dates. */
  readonly events: readonly NonNullable<ReturnType<typeof occurrenceJsonLd>>[];
}

function mostCommon(values: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return (
    [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0]?.[0] ?? ""
  );
}

export function seriesPageTitle(
  name: string,
  upcoming: number,
  place: string | null,
): string {
  const dates = plural(upcoming, "upcoming date");
  return pageTitle(
    firstFitting([
      ...(place ? [`${name} at ${place}: ${dates}`] : []),
      `${name}: ${dates}`,
      ...(place ? [`${name} at ${place}`] : []),
      name,
    ]),
  );
}

function seriesAnswers(
  series: EventSeriesGroup,
  places: readonly PlaceLink[],
): EventAnswer[] {
  const next = series.upcoming[0];
  if (!next) {
    return [];
  }
  const answers: EventAnswer[] = [];
  const time = eventTimeLabel(next.event.dateOrCadence, next.date);
  const nextPlace =
    eventVenue(next.event)?.name ??
    eventVenueLabel(next.event.venue, next.event.name);
  const later = series.upcoming.length - 1;
  answers.push({
    question: `When is the next ${series.name}?`,
    answer: `${longDay(next.date)}${time ? `, ${time}` : ""}${
      nextPlace === "Online" ? ", online" : nextPlace ? `, at ${nextPlace}` : ""
    }.${
      later > 0
        ? ` ${plural(later, "more date is", "more dates are")} listed after that, through ${formatBuffaloDate(series.upcoming.at(-1)!.date, { month: "long", day: "numeric", year: "numeric" })}.`
        : ""
    }`,
  });
  if (places.length === 1) {
    const [place] = places;
    answers.push({
      question: `Where is ${series.name}?`,
      answer:
        place!.name === "Online"
          ? "Online. The host's page has the link."
          : `At ${place!.name}${place!.address ? `, ${place!.address}` : ""}.`,
    });
  } else if (places.length > 1) {
    const named = places.slice(0, 5).map((place) => place.name);
    const more = places.length - named.length;
    answers.push({
      question: `Where is ${series.name}?`,
      answer: `At ${plural(places.length, "place")}: ${listOf(
        more > 0 ? [...named, `${plural(more, "other")}`] : named,
      )}. Each date below names its place.`,
    });
  }
  answers.push({
    question: `Who runs ${series.name}?`,
    answer: `${series.host}. Buffalo Projects lists the dates the host publishes and links to the host's page to register.`,
  });
  const admissions = new Set(series.members.map((event) => event.admission));
  if (admissions.size === 1 && admissions.has("free")) {
    answers.push({
      question: `Is ${series.name} free?`,
      answer: `Yes. ${series.host} lists it as free.`,
    });
  } else if (admissions.size === 1 && admissions.has("paid")) {
    answers.push({
      question: `Is ${series.name} free?`,
      answer: `No. ${series.host} lists it as a paid event; its page has the price.`,
    });
  }
  return answers;
}

export function buildSeriesPage(
  series: EventSeriesGroup,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
  hostSlug: HostSlugLookup,
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): SeriesPageModel {
  const all = listEventSeries(events, today);
  const summary = summarizeSeries(series, all, past, firstSeenAt);
  const venues = listEventVenues(events, today);
  const places = placesOf(series.members, venues);
  const single = places.length === 1 ? places[0]!.name : null;
  const upcoming = series.upcoming;
  const first = upcoming[0]?.date ?? null;
  const last = upcoming.at(-1)?.date ?? null;
  const slug = hostSlug(series.organizationId);
  const kind = mostCommon(series.members.map((event) => event.type.trim()));
  const audience = mostCommon(
    series.members.map((event) => event.audience.trim()),
  );
  const where =
    single === "Online"
      ? " online"
      : single
        ? ` at ${single}`
        : places.length > 1
          ? ` at ${plural(places.length, "place")}`
          : "";
  return {
    summary,
    series,
    path: seriesPath(series.slug),
    title: seriesPageTitle(
      series.name,
      upcoming.length,
      single && single !== "Online" ? single : null,
    ),
    heading: series.name,
    description: metaDescription(
      first && last
        ? `${series.name}, hosted by ${series.host}: ${plural(upcoming.length, "upcoming date")}${first === last ? ` on ${shortDate(first)}` : `, ${dateRangeLabel(first, last)}`}${where}. Times, places, and links to register with the host.`
        : `${series.name}, hosted by ${series.host}.`,
    ),
    about: kind
      ? `${kind.charAt(0).toUpperCase()}${kind.slice(1)}${audience ? ` for ${audience}` : ""}`
      : "",
    hostName: series.host,
    hostPath: slug ? organizationPath(slug) : null,
    places,
    nextDate: first,
    record: historySentence(seriesHistory(series, all, past), "date", today),
    groups: weekGroups(upcoming, today, hostSlug),
    rows: datedRows(upcoming, hostSlug),
    answers: seriesAnswers(series, places),
    events: upcoming
      .slice(0, 10)
      .map(({ event, date }) => occurrenceJsonLd(event, date, hostSlug))
      .filter((node) => node !== null),
  };
}

export interface VenuePageModel {
  readonly venue: EventVenue;
  readonly path: string;
  readonly indexable: boolean;
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  readonly groups: readonly EventListGroup[];
  readonly rows: readonly EventListRow[];
  readonly hosts: readonly HostLink[];
  /** Recurring programs at this venue that have their own page. */
  readonly series: readonly { name: string; path: string; count: number }[];
  readonly answers: readonly EventAnswer[];
  readonly lastModified: string | undefined;
}

export function venuePageTitle(name: string, count: number): string {
  const upcoming = `${count.toLocaleString("en-US")} upcoming`;
  return pageTitle(
    firstFitting([
      `Events at ${name}: ${upcoming}`,
      `${name}: ${upcoming} events`,
      `Events at ${name}`,
      name,
    ]),
  );
}

export function buildVenuePage(
  venue: EventVenue,
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
  hostSlug: HostSlugLookup,
): VenuePageModel {
  const count = venue.upcoming.length;
  const hosts = hostLinks(venue.upcoming, hostSlug);
  const ids = new Set(venue.upcoming.map(({ event }) => event.id));
  const all = listEventSeries(events, today);
  const series = all
    .filter((group) => group.members.some((event) => ids.has(event.id)))
    .map((group) => summarizeSeries(group, all, past))
    .filter((summary) => summary.indexable)
    .map((summary) => ({
      name: summary.series.name,
      path: summary.path,
      count: summary.upcomingCount,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12);
  const soon = venue.upcoming.filter(({ date }) => date <= addDays(today, 6));
  const answers: EventAnswer[] = [];
  if (soon.length > 0) {
    const names = [...new Set(soon.map(({ event }) => event.name))];
    answers.push({
      question: `What's on at ${venue.name} this week?`,
      answer: `${plural(soon.length, "event")} through ${longDay(addDays(today, 6))}${
        names.length > 0 ? `, including ${listOf(names.slice(0, 3))}` : ""
      }.`,
    });
  }
  if (venue.address) {
    answers.push({
      question: `Where is ${venue.name}?`,
      answer: `${venue.address}.`,
    });
  }
  if (hosts.length > 0) {
    answers.push({
      question: `Who hosts events at ${venue.name}?`,
      answer: `${listOf(
        hosts
          .slice(0, 3)
          .map((host) => `${host.name} (${plural(host.eventCount, "event")})`),
      )}${hosts.length > 3 ? `, and ${plural(hosts.length - 3, "other host")}` : ""}.`,
    });
  }
  const topHost = hosts[0]?.name;
  return {
    venue,
    path: venuePath(venue.slug),
    indexable: isIndexableVenue(venue),
    title: venuePageTitle(venue.name, count),
    heading: `Events at ${venue.name}`,
    description: metaDescription(
      `${plural(count, "upcoming event")} at ${venue.name}${venue.address ? `, ${venue.address}` : ""}${topHost ? `, from ${topHost}${hosts.length > 1 ? " and others" : ""}` : ""}. Dates, times, and links to each host.`,
    ),
    groups: weekGroups(venue.upcoming, today, hostSlug),
    rows: datedRows(venue.upcoming, hostSlug),
    hosts,
    series,
    answers,
    lastModified: newestCheckedAt(venue.upcoming),
  };
}

/**
 * This weekend in Buffalo: Friday through Sunday. From Monday to Thursday
 * that is the coming weekend; from Friday on, the one under way, listed from
 * today so nothing already over shows.
 */
export function weekendRange(today: string): {
  friday: string;
  sunday: string;
  from: string;
} {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  // Sunday is 0: the weekend started two days earlier.
  const offset = weekday === 0 ? -2 : 5 - weekday;
  const friday = addDays(today, offset);
  const sunday = addDays(friday, 2);
  return { friday, sunday, from: friday > today ? friday : today };
}

export function weekendEvents(
  events: readonly PublishedEvent[],
  today: string,
): DatedTopicEvent[] {
  const { from, sunday } = weekendRange(today);
  return events
    .flatMap((event) => {
      const date = eventUpcomingDate(event, from);
      if (!date || date > sunday) {
        return [];
      }
      // A multi-day event under way lists on the first day it is open.
      return [{ event, date: date < from ? from : date }];
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.event.name.localeCompare(b.event.name) ||
        a.event.id.localeCompare(b.event.id),
    );
}

export interface WeekendPageModel {
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  readonly count: number;
  readonly indexable: boolean;
  readonly range: { friday: string; sunday: string; from: string };
  readonly groups: readonly EventListGroup[];
  readonly rows: readonly EventListRow[];
  readonly answers: readonly EventAnswer[];
  /** When the listings were last refreshed, shown as "Updated …". */
  readonly updatedAt: string;
  readonly lastModified: string | undefined;
}

export function buildWeekendPage(
  events: readonly PublishedEvent[],
  today: string,
  updatedAt: string,
  hostSlug: HostSlugLookup,
): WeekendPageModel {
  const range = weekendRange(today);
  const dated = weekendEvents(events, today);
  const label = dateRangeLabel(range.friday, range.sunday);
  const heading = `Things to Do in Buffalo This Weekend (${label})`;
  const rows = datedRows(dated, hostSlug);
  const days = [...new Set(dated.map((entry) => entry.date))];
  const free = dated.filter(({ event }) => event.admission === "free");
  const answers: EventAnswer[] = [];
  if (dated.length > 0) {
    answers.push({
      question: "What is there to do in Buffalo this weekend?",
      answer: `${plural(dated.length, "public event")} ${range.from === range.sunday ? `on ${longDay(range.sunday)}` : `from ${longDay(range.from)} to ${longDay(range.sunday)}`}, including ${listOf(
        [...new Set(dated.map(({ event }) => event.name))].slice(0, 3),
      )}. Each listing links to its host for times, tickets, and registration.`,
    });
  }
  if (free.length > 0) {
    answers.push({
      question: "Are there free events in Buffalo this weekend?",
      answer: `Yes. ${plural(free.length, "listing says", "listings say")} admission is free, including ${listOf(
        [...new Set(free.map(({ event }) => event.name))].slice(0, 3),
      )}.`,
    });
  }
  return {
    title: pageTitle(heading),
    heading,
    description: metaDescription(
      `${dated.length > 0 ? `${plural(dated.length, "public event")}` : "Public events"} in Buffalo and WNY this weekend, ${label}: shows, concerts, family and library programs, markets, and meetups, by day.`,
    ),
    count: dated.length,
    indexable: dated.length >= MIN_INDEXABLE_TOPIC_EVENTS,
    range,
    groups: days.map((date) => ({
      id: date,
      label: longDay(date),
      rows: datedRows(
        dated.filter((entry) => entry.date === date),
        hostSlug,
      ),
    })),
    rows,
    answers,
    updatedAt,
    lastModified: newestCheckedAt(dated),
  };
}

/** The newest listing's first appearance, so lastmod moves only on a new event. */
function newestFirstSeen(
  rows: readonly DatedTopicEvent[],
  firstSeenAt: (event: PublishedEvent) => string | undefined = () => undefined,
): string | undefined {
  return rows
    .map(({ event }) => firstSeenAt(event) ?? event.checkedAt)
    .sort()
    .at(-1);
}

/** Series, venue, and weekend pages a sitemap should list. */
export function indexableEventHubPages(
  events: readonly PublishedEvent[],
  today: string,
  past: readonly PastEventEntry[],
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): { path: string; lastModified: string | undefined }[] {
  const all = listEventSeries(events, today);
  const weekend = weekendEvents(events, today);
  return [
    ...(weekend.length >= MIN_INDEXABLE_TOPIC_EVENTS
      ? [
          {
            path: "/events/this-weekend",
            lastModified: newestCheckedAt(weekend),
          },
        ]
      : []),
    ...all
      .map((series) => summarizeSeries(series, all, past, firstSeenAt))
      .filter((summary) => summary.listed && summary.indexable)
      .map((summary) => ({
        path: summary.path,
        lastModified: summary.lastModified,
      })),
    ...listEventVenues(events, today)
      .filter(isIndexableVenue)
      .map((venue) => ({
        path: venuePath(venue.slug),
        lastModified: newestFirstSeen(venue.upcoming, firstSeenAt),
      })),
  ];
}

/** How many venue and series links a browse block carries, each. */
export const PLACE_BROWSE_LINKS = 20;

/**
 * Direct links to the busiest indexable venue and series pages, so a hub
 * that lists events reaches them in one hop. Venues use the sitemap's rule;
 * a series with two upcoming dates is indexable whatever its past.
 */
export function eventPlaceBrowseLinks(
  events: readonly PublishedEvent[],
  today: string,
  limit = PLACE_BROWSE_LINKS,
): { href: string; label: string }[] {
  const venues = listEventVenues(events, today)
    .filter(isIndexableVenue)
    .slice(0, limit)
    .map((venue) => ({
      href: venuePath(venue.slug),
      label: `Events at ${venue.name}`,
    }));
  const series = listEventSeries(events, today)
    .filter((group) => group.upcoming.length >= MIN_INDEXABLE_SERIES_UPCOMING)
    .sort(
      (a, b) =>
        b.upcoming.length - a.upcoming.length || a.name.localeCompare(b.name),
    )
    .slice(0, limit)
    .map((group) => ({ href: seriesPath(group.slug), label: group.name }));
  return [...venues, ...series];
}
