import type { searchEventsMcpInputSchema } from "@buffalo/schema";
import { cappedLimit, EVENT_TOPIC_SLUGS } from "@buffalo/schema";
import { z } from "zod";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { localEventTimes, type LocalEventTimes } from "@/events/eventTiming";
import { EventFeedSchema, EVENT_FEEDS } from "@/events/feeds";
import { hostHistory, historySentence } from "@/events/hostHistory";
import { weekendRange } from "@/events/hubPages";
import { seriesSlug } from "@/events/identity";
import { calendarOccurrenceTiming } from "@/events/occurrence";
import {
  EventsSnapshotCoverageSchema,
  PublishedEventSchema,
  type PublishedEvent,
  type PublishedEventsSnapshot,
} from "@/events/schema";
import {
  searchEvents,
  type EventSearchMatch,
  type EventSearchQuery,
} from "@/events/search";
import type { PastEventEntry } from "@/events/series";
import { eventTopicsFor } from "@/events/topics";
import { topicsNamedIn } from "@/events/topicWords";
import { eventVenue, venuePath, venueSlug } from "@/events/venuePages";
import { findKnownVenue } from "@/events/venues";
import { weekendPicksNow } from "@/events/weekendPicks";
import { eventPath } from "@/lib/pagePaths";
import { agentPageUrl } from "@/lib/publicPages";
import { closestWords } from "@/lib/wordMatch";
import {
  pageSourceRuns,
  SourceLedgerRunSchema,
  SourcePageCursorSchema,
  SourcePageSchema,
} from "@/publicData/sourceLedger";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

const isoDate = z.iso.date();

export const getEventMcpInputSchema = z
  .object({
    id: z
      .string()
      .min(1)
      .max(200)
      .describe("events[].id, or the end of its page URL."),
    history: z
      .boolean()
      .optional()
      .describe("Adds the host's past and upcoming dates."),
    host: z
      .string()
      .min(1)
      .max(120)
      .optional()
      .describe("With history: another host, as search_events returns it."),
  })
  .strict();

const localTimeFields = {
  start: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Local start of nextDate (or startDate): ISO 8601 with its UTC offset, such as "2026-12-12T18:00:00-05:00", when the host stated a time; the date alone when it did not. Read it in timeZone.',
    ),
  end: z
    .string()
    .nullable()
    .optional()
    .describe(
      "Local end in the same form, only when the host stated one; null otherwise. Never assume a length.",
    ),
  timeZone: z
    .literal(BUFFALO_TIME_ZONE)
    .optional()
    .describe("The zone start and end are in: always America/New_York."),
};

/** A published event plus the facts an agent needs to act on it. */
export const AgentEventSchema = PublishedEventSchema.safeExtend({
  detailUrl: z.url().describe("Buffalo Projects page for the event."),
  nextDate: isoDate
    .nullable()
    .describe("Next occurrence on or after the searched start date."),
  ...localTimeFields,
});

/** Structured Buffalo-local start and end for the occurrence on `date`. */
export function agentEventTimes(
  event: Pick<PublishedEvent, "dateOrCadence" | "startDate">,
  date: string | null,
): LocalEventTimes {
  const day = date ?? event.startDate;
  return localEventTimes(
    day ? calendarOccurrenceTiming(event, day) : null,
    event.dateOrCadence,
  );
}

export type AgentEvent = z.infer<typeof AgentEventSchema>;

const SUMMARY_DESCRIPTION_CHARS = 200;
const event = PublishedEventSchema.shape;

/**
 * What a list of events needs to choose from. Fifty full events were 85,734
 * characters, past Claude Code's per-tool limit (aao suite, 2026-12-08), so the
 * full record stays behind detail: "full" and get_event. Loose, so a full
 * event validates too.
 */
export const AgentEventSummarySchema = z.looseObject({
  id: event.id,
  name: event.name,
  type: event.type,
  status: event.status,
  dateOrCadence: event.dateOrCadence,
  startDate: event.startDate,
  isRecurring: event.isRecurring,
  host: event.host,
  organization: event.organization,
  venue: event.venue,
  place: event.place,
  audience: event.audience,
  admission: event.admission,
  topics: z
    .array(z.enum(EVENT_TOPIC_SLUGS))
    .optional()
    .describe("The /events/topic/{slug} topics this event is filed under."),
  description: event.description,
  sourceUrl: event.sourceUrl,
  checkedAt: event.checkedAt,
  detailUrl: AgentEventSchema.shape.detailUrl,
  nextDate: AgentEventSchema.shape.nextDate,
  ...localTimeFields,
  upcomingDates: z
    .array(isoDate)
    .optional()
    .describe(
      "Up to four listed dates from the searched start date on, for this event and every other listing of the same event (a weekly meetup is often one listing per date). Only these are listed: never infer a date the source did not list. get_event with history true shows a host's past pattern.",
    ),
});

/**
 * The same event listed once per date: same series and same name. A series
 * alone is too broad (a library's whole calendar is one family).
 */
function sameEventKey(event: Pick<PublishedEvent, "seriesId" | "name">) {
  return `${event.seriesId}\u0000${event.name.trim().toLowerCase()}`;
}

/**
 * Every listed date per event from `from` on. Feeds often publish a weekly
 * meetup as one record per date, so one record's own dates undersell it.
 */
export function sameEventDates(
  events: readonly PublishedEvent[],
  from: string,
): Map<string, string[]> {
  const dates = new Map<string, Set<string>>();
  for (const event of events) {
    const key = sameEventKey(event);
    const listed = dates.get(key) ?? new Set<string>();
    for (const date of event.occurrenceDates) {
      if (date >= from) {
        listed.add(date);
      }
    }
    dates.set(key, listed);
  }
  return new Map(
    [...dates].map(([series, listed]) => [series, [...listed].sort()]),
  );
}

function summarizeEvent(
  full: AgentEvent,
  from: string,
  series: ReadonlyMap<string, readonly string[]>,
) {
  return AgentEventSummarySchema.parse({
    id: full.id,
    name: full.name,
    type: full.type,
    status: full.status,
    dateOrCadence: full.dateOrCadence,
    startDate: full.startDate,
    isRecurring: full.isRecurring,
    host: full.host,
    organization: full.organization,
    venue: full.venue,
    place: full.place,
    audience: full.audience,
    admission: full.admission,
    topics: eventTopicsFor(full).map(({ slug }) => slug),
    description:
      full.description && full.description.length > SUMMARY_DESCRIPTION_CHARS
        ? `${full.description.slice(0, SUMMARY_DESCRIPTION_CHARS - 1).trimEnd()}…`
        : full.description,
    sourceUrl: full.sourceUrl,
    checkedAt: full.checkedAt,
    detailUrl: full.detailUrl,
    nextDate: full.nextDate,
    start: full.start,
    end: full.end,
    timeZone: full.timeZone,
    upcomingDates: (
      series.get(sameEventKey(full)) ??
      full.occurrenceDates.filter((date) => date >= from)
    ).slice(0, 4),
  });
}

const eventsGuidanceSchema = z.object({
  organizerAuthority: z.string(),
  programming: z.string(),
  privacy: z.string(),
});

/** How many of the closest events a search that found nothing shows. */
const CLOSEST_EVENTS = 5;

const noMatchSchema = z.object({
  without: z
    .array(z.object({ filter: z.string(), matching: z.number().int().min(1) }))
    .describe("Each filter that, dropped by itself, leaves events."),
  closest: z
    .object({
      search: z
        .object({
          query: z.string().optional(),
          topic: z.array(z.enum(EVENT_TOPIC_SLUGS)).optional(),
        })
        .describe(
          "The arguments that find them all, beside your other filters.",
        ),
      matching: z.number().int().min(1),
      events: z.array(AgentEventSummarySchema),
    })
    .nullable()
    .describe("The nearest search that finds something, and its first events."),
  note: z.string(),
});

export const searchEventsMcpOutputSchema = z.object({
  events: z.array(AgentEventSummarySchema),
  noMatch: noMatchSchema
    .optional()
    .describe(
      "Present when nothing matched: what to drop, and the closest events. Those did not match what was asked, so say that before offering one.",
    ),
  pagination: z.object({
    offset: z.number().int().min(0),
    limit: z.number().int().min(1),
    nextOffset: z.number().int().min(0).nullable(),
    totalMatching: z.number().int().min(0),
  }),
  coverage: z.object({
    generatedAt: z.iso.datetime(),
    publishedEventCount: z.number().int().min(0),
    from: isoDate,
    to: isoDate.nullable(),
    venue: z
      .object({ slug: z.string(), pageUrl: z.url() })
      .optional()
      .describe(
        "Only with a venue filter: the venue page slug it was read as and that page. No events means none listed there in the window, or a venue the index does not know.",
      ),
  }),
  guidance: eventsGuidanceSchema,
});

const observedDatesSchema = {
  pastCount: z
    .number()
    .int()
    .min(0)
    .describe("Past dates Buffalo Projects saw listed by the source."),
  upcomingCount: z.number().int().min(0),
  firstDate: isoDate
    .nullable()
    .describe("The earliest listed date on record, past or upcoming."),
  lastPastDate: isoDate.nullable(),
  nextDate: isoDate.nullable(),
  everyMonth: z
    .object({ from: isoDate, to: isoDate, months: z.number().int() })
    .nullable()
    .describe(
      "Set only when every calendar month from `from` to `to` had a listed date. Not a stated cadence.",
    ),
};

/** A host's record on get_event with history: the record, and how to say it. */
const eventHistorySchema = z.object({
  record: z
    .object({
      host: z.string(),
      ...observedDatesSchema,
      summary: z.string().nullable(),
      series: z.array(
        z.object({
          name: z.string(),
          host: z.string(),
          detailUrl: z
            .url()
            .nullable()
            .describe("The series page while it has upcoming dates."),
          ...observedDatesSchema,
          summary: z.string().nullable(),
        }),
      ),
    })
    .nullable()
    .describe("Null when no events are on record for that host."),
  note: z
    .string()
    .describe("How to say the record: counts are what was observed."),
});

export const getEventMcpOutputSchema = z.object({
  event: AgentEventSchema.nullable(),
  history: eventHistorySchema
    .optional()
    .describe("Only when asked with history: true."),
  guidance: eventsGuidanceSchema,
});

export const listEventSourcesMcpOutputSchema = z.object({
  checkedAt: z.iso.datetime(),
  coverage: EventsSnapshotCoverageSchema,
  sources: z.array(
    SourceLedgerRunSchema.partial({
      collector: true,
      observed: true,
      previous: true,
    }),
  ),
  feeds: z.array(
    EventFeedSchema.pick({
      id: true,
      organization: true,
      format: true,
      url: true,
    }),
  ),
  pagination: SourcePageSchema.optional(),
});

export const listEventSourcesMcpInputSchema = z
  .object({
    detail: z
      .enum(["summary", "full"])
      .default("summary")
      .describe("full adds its collector and earlier counts."),
    limit: cappedLimit(200, 50).describe("Default 50, most 200."),
    cursor: SourcePageCursorSchema.optional(),
  })
  .strict();

/** Fixed reads for tests; each defaults to what is published now. */
export interface EventsReadOptions {
  snapshot?: PublishedEventsSnapshot;
  today?: () => string;
  /** Past dates on record; defaults to the live records and ledger. */
  past?: readonly PastEventEntry[];
  /** When each event was first listed, by id; defaults to the committed ledger. */
  firstSeen?: FirstSeenEntries;
}

function eventsGuidance(): z.infer<typeof eventsGuidanceSchema> {
  return {
    organizerAuthority:
      "The credited organizer remains authoritative. Confirm time, place, cost, and registration at sourceUrl before relying on an event.",
    programming:
      "Listed events are independently organized, not Buffalo Projects programming. This tool never registers anyone or confirms attendance.",
    privacy:
      "Search with event criteria only. Do not send names, contact details, or other personal information.",
  };
}

function toAgentEvent(
  event: PublishedEvent,
  nextDate: string | null,
): AgentEvent {
  return {
    ...event,
    detailUrl: agentPageUrl(eventPath(event.id)),
    nextDate,
    ...agentEventTimes(event, nextDate),
  };
}

/**
 * The venue page slug a `venue` argument names: a /events/venue/{slug} URL or
 * path, a slug, or a venue name, read the way venue pages group events.
 */
export function requestedVenueSlug(venue: string): string {
  const fromPath = /\/events\/venue\/([^/?#\s]+)/u.exec(venue)?.[1];
  if (fromPath) {
    try {
      return decodeURIComponent(fromPath);
    } catch {
      return fromPath;
    }
  }
  // A known venue's other name ("Kenmore Branch Library") answers with the
  // canonical page's slug, so the returned pageUrl opens that page.
  const known = findKnownVenue(venue);
  return known ? seriesSlug(known.shortName) : venueSlug(venue);
}

/**
 * Whether an event is at the requested venue, as its /events/venue/{slug}
 * page would list it. A known venue's other names ("Kenmore Branch Library"
 * for "Kenmore Library") resolve through the same table the pages use.
 */
function isAtVenue(event: PublishedEvent, venue: string, slug: string) {
  const at = eventVenue(event);
  if (!at) {
    return false;
  }
  if (at.slug === slug) {
    return true;
  }
  const known = findKnownVenue(venue, event.host);
  return known !== null && seriesSlug(known.shortName) === at.slug;
}

/** What `/mcp`'s instructions say about the Events tools. */
export const EVENTS_MCP_INSTRUCTIONS = [
  "Events: give the organizer and the date as they wrote it (dateOrCadence), and send people to the organizer to confirm or register. Never imply that Buffalo Projects runs or endorses an event, or registered anyone.",
] as const;

export type SearchEventsInput = z.output<typeof searchEventsMcpInputSchema>;
export type SearchEventsResult = z.infer<typeof searchEventsMcpOutputSchema>;

/** The live readers every Events tool shares, or the fixed ones tests pass. */
function eventsReaders(options: EventsReadOptions) {
  const readSnapshot = async () =>
    options.snapshot ??
    (await (await import("./readContext")).readEventContext()).snapshot;
  const today = options.today ?? (() => todayIso());
  /** Events first listed after `since`, by the ledger /events?new=1 reads. */
  const listedAfter = async <T extends { id: string }>(
    events: readonly T[],
    since: string,
  ): Promise<readonly T[]> => {
    const firstSeen =
      options.firstSeen ??
      (await import("@/changes/firstSeenLedger")).FIRST_SEEN_LEDGER.events;
    const threshold = Date.parse(since);
    return events.filter((event) => {
      const entry = firstSeen[event.id];
      return (
        entry !== undefined &&
        entry.removedAt === null &&
        Date.parse(entry.firstSeenAt) > threshold
      );
    });
  };
  return { readSnapshot, today, listedAfter };
}

/**
 * A way forward when no event matched: which filter emptied the list, and the
 * nearest events: the words without filler, then the topic they name, then
 * whichever words some event does use.
 */
async function noEventsMatched(
  events: readonly PublishedEvent[],
  asked: EventSearchQuery,
  summary: (match: EventSearchMatch) => z.infer<typeof AgentEventSummarySchema>,
): Promise<z.infer<typeof noMatchSchema>> {
  const run = (change: Partial<EventSearchQuery>) =>
    searchEvents(events, {
      ...asked,
      ...change,
      offset: 0,
      limit: CLOSEST_EVENTS,
    });
  const filters: readonly [string, boolean, Partial<EventSearchQuery>][] = [
    ["query", asked.text !== null, { text: null }],
    ["host", asked.host !== null, { host: null }],
    ["type", asked.type !== null, { type: null }],
    ["topic", Boolean(asked.topics?.length), { topics: null }],
    ["to", asked.to !== null, { to: null }],
  ];
  const without = filters
    .filter(([, set]) => set)
    .map(([filter, , off]) => ({ filter, matching: run(off).totalMatching }))
    .filter(({ matching }) => matching > 0);

  const words = [asked.text, asked.type].filter(Boolean).join(" ");
  const topic = asked.topics?.length ? [] : topicsNamedIn(words);
  const byTopic = topic.length
    ? run({ text: null, type: null, topics: topic })
    : null;
  const byWords = byTopic?.totalMatching
    ? null
    : await closestWords(
        words,
        (text) => run({ text, type: null }).totalMatching,
      );
  const found = byTopic?.totalMatching
    ? byTopic
    : byWords
      ? run({ text: byWords.kept, type: null })
      : null;
  const search = byWords ? { query: byWords.kept } : { topic };
  const said = byWords ? `"${byWords.kept}"` : `the topic ${topic.join(", ")}`;
  return {
    without,
    closest: found
      ? {
          search,
          matching: found.totalMatching,
          events: found.matches.map(summary),
        }
      : null,
    note: [
      words
        ? `No listed event matches "${words}" with these filters.`
        : "No listed event matches these filters.",
      found
        ? `The closest are ${found.totalMatching} under ${said}: say they are not what was asked for.`
        : null,
      without.length
        ? `Dropping one filter leaves: ${without
            .map(({ filter, matching }) => `${filter} ${matching}`)
            .join(", ")}.`
        : null,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/**
 * One search of published events, as search_events answers it on /mcp, at
 * GET /api/events and everywhere else.
 */
export async function searchAgentEvents(
  input: SearchEventsInput,
  options: EventsReadOptions = {},
): Promise<SearchEventsResult> {
  const { readSnapshot, today, listedAfter } = eventsReaders(options);
  const snapshot = await readSnapshot();
  const weekend = input.picks === "weekend" ? weekendRange(today()) : null;
  const from = input.from ?? weekend?.from ?? today();
  const to = input.to ?? weekend?.sunday ?? null;
  const series = sameEventDates(snapshot.events, from);
  const venue = input.venue?.trim() || null;
  const venueSlugWanted = venue === null ? null : requestedVenueSlug(venue);
  const atVenue =
    venue === null || venueSlugWanted === null
      ? snapshot.events
      : snapshot.events.filter((event) =>
          isAtVenue(event, venue, venueSlugWanted),
        );
  const listed = input.newSince
    ? await listedAfter(atVenue, input.newSince)
    : atVenue;
  const picked = weekend
    ? new Set(
        weekendPicksNow(snapshot.events, today()).days.flatMap(({ picks }) =>
          picks.map(({ event }) => event.id),
        ),
      )
    : null;
  const candidates = picked
    ? listed.filter(({ id }) => picked.has(id))
    : listed;
  const query: EventSearchQuery = {
    text: input.query?.trim() || null,
    from,
    to,
    host: input.host?.trim() || null,
    type: input.type?.trim() || null,
    topics: input.topic ?? null,
    offset: input.offset,
    limit: input.limit,
  };
  const result = searchEvents(candidates, query);
  const summary = (match: EventSearchMatch) =>
    summarizeEvent(toAgentEvent(match.event, match.nextDate), from, series);
  return searchEventsMcpOutputSchema.parse({
    events: result.matches.map((match) =>
      input.detail === "full"
        ? toAgentEvent(match.event, match.nextDate)
        : summary(match),
    ),
    noMatch:
      result.totalMatching === 0
        ? await noEventsMatched(candidates, query, summary)
        : undefined,
    pagination: {
      offset: input.offset,
      limit: input.limit,
      nextOffset: result.nextOffset,
      totalMatching: result.totalMatching,
    },
    coverage: {
      generatedAt: snapshot.generatedAt,
      publishedEventCount: snapshot.events.length,
      from,
      to,
      venue: venueSlugWanted
        ? {
            slug: venueSlugWanted,
            pageUrl: agentPageUrl(venuePath(venueSlugWanted)),
          }
        : undefined,
    },
    guidance: eventsGuidance(),
  });
}

/**
 * One published event by id, with its next date from today on: get_event and
 * the ChatGPT card both read it here.
 */
export function findAgentEvent(
  events: readonly PublishedEvent[],
  id: string,
  today: string,
): AgentEvent | null {
  const event = events.find((candidate) => candidate.id === id);
  return event
    ? toAgentEvent(
        event,
        event.occurrenceDates.find((date) => date >= today) ?? null,
      )
    : null;
}

/** One host's observed record, read only when get_event is asked for it. */
async function readHostHistory(
  host: string,
  events: readonly PublishedEvent[],
  day: string,
  fixedPast: readonly PastEventEntry[] | undefined,
): Promise<z.input<typeof eventHistorySchema>> {
  const past = fixedPast ?? (await readPastEvents(day));
  const record = hostHistory(host, events, day, past);
  return {
    record: record
      ? {
          ...record,
          summary: historySentence(record, "event", day),
          series: record.series.map(({ path, ...series }) => ({
            ...series,
            detailUrl: path ? agentPageUrl(path) : null,
            summary: historySentence(series, "date", day),
          })),
        }
      : null,
    note: 'Counts and dates are what the host\'s public sources listed while Buffalo Projects read them, starting when it began reading. Say "on record"; do not describe them as how often the host runs events.',
  };
}

async function readPastEvents(day: string): Promise<readonly PastEventEntry[]> {
  const [{ readEventContext }, { collectPastEventEntries }] = await Promise.all(
    [import("./readContext"), import("./history")],
  );
  const context = await readEventContext(day);
  return collectPastEventEntries(day, context.records, context.firstSeen);
}

export async function answerEvent(
  { id, history, host }: z.output<typeof getEventMcpInputSchema>,
  options: EventsReadOptions = {},
): Promise<z.input<typeof getEventMcpOutputSchema>> {
  const { readSnapshot, today } = eventsReaders(options);
  const { events } = await readSnapshot();
  const day = today();
  const event = findAgentEvent(events, id, day);
  const historyHost = host ?? event?.host;
  return {
    event,
    history:
      history && historyHost
        ? await readHostHistory(historyHost, events, day, options.past)
        : undefined,
    guidance: eventsGuidance(),
  };
}

export async function answerEventSources(
  { detail, limit, cursor }: z.output<typeof listEventSourcesMcpInputSchema>,
  options: EventsReadOptions = {},
): Promise<z.input<typeof listEventSourcesMcpOutputSchema>> {
  const snapshot = await eventsReaders(options).readSnapshot();
  const page = pageSourceRuns(snapshot.sourceRuns, { limit, cursor });
  return {
    checkedAt: snapshot.generatedAt,
    coverage: snapshot.coverage,
    sources:
      detail === "full"
        ? page.items
        : page.items.map(
            ({ collector: _c, observed: _o, previous: _p, ...run }) => run,
          ),
    feeds: [...EVENT_FEEDS],
    pagination: page.pagination,
  };
}
