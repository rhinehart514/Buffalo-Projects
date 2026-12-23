import {
  HOLIDAYS_PATH,
  HOLIDAY_THEMES,
  MIN_INDEXABLE_HOLIDAY_EVENTS,
  holidaySeason,
  holidayThemePath,
  isSeasonalThemeEvent,
  isHolidayBrowseSeason,
  occurrenceWithin,
  themeWindow,
  upcomingHolidayEvents,
  type DatedHolidayEvent,
  type HolidayTheme,
  type HolidayThemeSlug,
} from "./holidays";
import { dateRangeLabel, occurrenceJsonLd, type EventAnswer } from "./hubPages";
import type { PublishedEvent } from "./schema";
import {
  toRow,
  topicHubLinks,
  type EventListGroup,
  type EventListRow,
  type IndexLink,
  type HostSlugLookup,
} from "./topicPages";
import { eventStartMinutes, newestCheckedAt } from "./topics";
import { eventVenue } from "./venuePages";
import { venueAddress } from "./venues";

import { counted } from "@/lib/counted";
import { metaDescription, pageTitle, TITLE_LIMIT } from "@/lib/searchSnippet";
import { addDays, shortClockLabel } from "@/time/buffaloDate";
import { thanksgivingDay } from "@/time/buffaloDate";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** Event JSON-LD nodes per page: the soonest listings, each its own page's entity. */
const MAX_EVENT_NODES = 30;

export interface HolidayThemeLink {
  readonly slug: HolidayThemeSlug;
  readonly label: string;
  readonly heading: string;
  readonly path: string;
  readonly count: number;
  readonly indexable: boolean;
}

type EventNode = NonNullable<ReturnType<typeof occurrenceJsonLd>>;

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

function firstFitting(candidates: readonly string[]): string {
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    candidates.at(-1)!
  );
}

/** "Shea's Performing Arts Center, Buffalo": the place and its town. */
export function venueAndTown(event: PublishedEvent): string | null {
  const place = eventVenue(event);
  if (!place) {
    return event.venue.trim() || null;
  }
  const town = venueAddress(
    event.place?.label ?? event.venue,
    event.host,
  ).addressLocality;
  return town && !place.name.toLowerCase().includes(town.toLowerCase())
    ? `${place.name}, ${town}`
    : place.name;
}

function holidayRow(
  entry: DatedHolidayEvent,
  hostSlug: HostSlugLookup,
): EventListRow {
  const row = toRow(entry, hostSlug);
  return {
    ...row,
    id: `${entry.event.id}:${entry.date}`,
    venue: row.venue === "Online" ? row.venue : venueAndTown(entry.event),
  };
}

function dayGroups(
  rows: readonly DatedHolidayEvent[],
  hostSlug: HostSlugLookup,
): EventListGroup[] {
  const days = [...new Set(rows.map((row) => row.date))];
  return days.map((date) => ({
    id: date,
    label: longDay(date),
    day: {
      jumpLabel: formatBuffaloDate(date, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: undefined,
      }),
    },
    // A day reads in the order it happens; what gave no time comes last.
    rows: rows
      .filter((row) => row.date === date)
      .map((row) => ({
        row,
        start: eventStartMinutes(row.event.dateOrCadence, date),
      }))
      .sort(
        (a, b) =>
          (a.start ?? Infinity) - (b.start ?? Infinity) ||
          a.row.event.name.localeCompare(b.row.event.name),
      )
      .map(({ row }) => holidayRow(row, hostSlug)),
  }));
}

function eventNodes(
  rows: readonly DatedHolidayEvent[],
  hostSlug: HostSlugLookup,
): EventNode[] {
  return rows
    .slice(0, MAX_EVENT_NODES)
    .map(({ event, date }) => occurrenceJsonLd(event, date, hostSlug))
    .filter((node) => node !== null);
}

/** The listing's first appearance, so lastmod moves only when an event is new. */
function newestFirstSeen(
  rows: readonly DatedHolidayEvent[],
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): string | undefined {
  if (!firstSeenAt) {
    return newestCheckedAt(rows);
  }
  return rows
    .map(({ event }) => firstSeenAt(event) ?? event.checkedAt)
    .sort()
    .at(-1);
}

/** Every theme with its upcoming count, in taxonomy order. */
export function summarizeHolidayThemes(
  events: readonly PublishedEvent[],
  today: string,
): HolidayThemeLink[] {
  return HOLIDAY_THEMES.map((theme) => {
    const count = upcomingHolidayEvents(theme, events, today).length;
    return {
      slug: theme.slug,
      label: theme.label,
      heading: theme.heading,
      path: holidayThemePath(theme.slug),
      count,
      indexable: count >= MIN_INDEXABLE_HOLIDAY_EVENTS,
    };
  });
}

/** Every date in the window for each event the pattern names, by title. */
function whenAndWhere(
  theme: HolidayTheme,
  pattern: RegExp,
  events: readonly PublishedEvent[],
  today: string,
): string | null {
  const window = themeWindow(theme, today);
  const from = today > window.start ? today : window.start;
  const byName = new Map<
    string,
    { dates: Set<string>; places: Set<string>; host: string }
  >();
  for (const event of events) {
    if (!theme.matches(event) || !pattern.test(event.name)) {
      continue;
    }
    const dates = event.occurrenceDates.filter(
      (date) => date >= from && date <= window.end,
    );
    if (dates.length === 0) {
      continue;
    }
    const entry = byName.get(event.name) ?? {
      dates: new Set<string>(),
      places: new Set<string>(),
      host: event.host,
    };
    dates.forEach((date) => entry.dates.add(date));
    const place = venueAndTown(event);
    if (place) {
      entry.places.add(place);
    }
    byName.set(event.name, entry);
  }
  if (byName.size === 0) {
    return null;
  }
  const parts = [...byName.entries()]
    .map(([name, entry]) => {
      const dates = [...entry.dates].sort();
      const places = [...entry.places];
      // "at Buffalo Zoo (Buffalo Zoo)" says the host twice.
      const hostIsPlace = places.some((place) =>
        place.toLowerCase().startsWith(entry.host.toLowerCase()),
      );
      return {
        first: dates[0]!,
        text: `${name}: ${dateRangeLabel(dates[0]!, dates.at(-1)!)}${
          places.length === 1 ? ` at ${places[0]}` : ""
        }${hostIsPlace ? "" : ` (${entry.host})`}`,
      };
    })
    .sort(
      (a, b) => a.first.localeCompare(b.first) || a.text.localeCompare(b.text),
    )
    .slice(0, 5)
    .map((part) => part.text);
  return `${parts.join("; ")}.`;
}

const BALL_DROP = /\bball ?drop\b/iu;
const EVENING_STARTS = 17 * 60;

interface TimedEvent {
  readonly event: PublishedEvent;
  readonly date: string;
  readonly start: number | null;
}

/** New Year's Eve itself, in the order the day happens. */
function newYearsEveDay(
  rows: readonly DatedHolidayEvent[],
  year: number,
): TimedEvent[] {
  const eve = `${year}-12-31`;
  return (
    rows
      // A row holds only an event's next date; one also on the 30th still counts.
      .filter(
        ({ event, date }) =>
          date <= eve && occurrenceWithin(event, eve, eve) !== null,
      )
      .map(({ event }) => ({
        event,
        date: eve,
        start: eventStartMinutes(event.dateOrCadence, eve),
      }))
      .sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity))
  );
}

/** The city's ball drop at the Electric Tower, not a noon one or a watch party. */
function findBallDrop(day: readonly TimedEvent[]): TimedEvent | undefined {
  return day.find(
    ({ event, start }) =>
      BALL_DROP.test(event.name) &&
      /\belectric tower\b/iu.test(`${event.name} ${event.venue}`) &&
      (start === null || start >= EVENING_STARTS),
  );
}

/** "Noon Years Eve (10 am, The Buffalo History Museum)", one per place. */
function timedList(events: readonly TimedEvent[], limit: number): string {
  const places = new Set<string>();
  const named: string[] = [];
  for (const { event, start } of events) {
    const place = venueAndTown(event);
    // Two calendars can list one party; the place says it once.
    if (place && places.has(place)) {
      continue;
    }
    if (place) {
      places.add(place);
    }
    const detail = [start === null ? null : shortClockLabel(start), place]
      .filter(Boolean)
      .join(", ");
    named.push(`${event.name}${detail ? ` (${detail})` : ""}`);
  }
  return named.slice(0, limit).join("; ");
}

/** "Buffalo's ball drop celebration starts at 10 pm on Thursday, December 31, at Electric Tower, Buffalo." */
function ballDropSentence(drop: TimedEvent): string {
  const place = venueAndTown(drop.event);
  return `Buffalo's ball drop celebration ${
    drop.start === null ? "is" : `starts at ${shortClockLabel(drop.start)}`
  } on ${longDay(drop.date)}${place ? `, at ${place}` : ""}.`;
}

function newYearsEveAnswers(
  rows: readonly DatedHolidayEvent[],
  year: number,
): EventAnswer[] {
  const day = newYearsEveDay(rows, year);
  if (day.length === 0) {
    return [];
  }
  const drop = findBallDrop(day);
  const parties = day.filter(
    (row) => row !== drop && row.start !== null && row.start >= EVENING_STARTS,
  );
  const kidsTheme = HOLIDAY_THEMES.find(
    (theme) => theme.slug === "noon-years-eve",
  )!;
  const kids = day.filter(
    ({ event, start }) =>
      start !== null &&
      start < EVENING_STARTS &&
      (kidsTheme.matches(event) ||
        /\b(?:kids|children)\b/iu.test(event.audience)),
  );
  return [
    {
      question: "What is there to do on New Year's Eve in Buffalo?",
      answer: [
        drop
          ? `${ballDropSentence(drop)} ${counted(day.length, "event is", "events are")} listed that day.`
          : `${counted(day.length, "event is", "events are")} listed for ${longDay(day[0]!.date)}.`,
        parties.length > 0 ? `At night: ${timedList(parties, 3)}.` : null,
        kids.length > 0 ? `By day, for kids: ${timedList(kids, 3)}.` : null,
      ]
        .filter(Boolean)
        .join(" "),
    },
    ...(drop
      ? [
          {
            question: "When and where is the Buffalo ball drop?",
            answer: `${ballDropSentence(drop)} ${drop.event.host} lists it as “${drop.event.name}”.`,
          },
        ]
      : []),
    ...(parties.length > 0
      ? [
          {
            question: "Where are the New Year's Eve parties in Buffalo?",
            answer: `${timedList(parties, 6)}. Each listing links to the venue for tickets and age limits.`,
          },
        ]
      : []),
    ...(kids.length > 0
      ? [
          {
            question: "What can kids do on New Year's Eve in Buffalo?",
            answer: `${counted(kids.length, "daytime event is", "daytime events are")} listed for kids on ${longDay(day[0]!.date)}, including ${timedList(kids, 5)}.`,
          },
        ]
      : []),
  ];
}

function countAnswer(
  question: string,
  rows: readonly DatedHolidayEvent[],
): EventAnswer | null {
  if (rows.length === 0) {
    return null;
  }
  const names = [...new Set(rows.map(({ event }) => event.name))].slice(0, 3);
  return {
    question,
    answer: `${counted(rows.length, "event is", "events are")} listed${
      rows.length > 1
        ? ` from ${longDay(rows[0]!.date)} to ${longDay(rows.at(-1)!.date)}`
        : ` on ${longDay(rows[0]!.date)}`
    }, including ${listOf(names)}. Each listing links to its host for times, tickets, and registration.`,
  };
}

function freeAnswer(
  question: string,
  rows: readonly DatedHolidayEvent[],
): EventAnswer | null {
  const free = rows.filter(({ event }) => event.admission === "free");
  if (free.length === 0) {
    return null;
  }
  return {
    question,
    answer: `Yes. ${counted(free.length, "listing says", "listings say")} admission is free, including ${listOf(
      [...new Set(free.map(({ event }) => event.name))].slice(0, 3),
    )}.`,
  };
}

function inMonth(
  rows: readonly DatedHolidayEvent[],
  yearMonth: string,
): DatedHolidayEvent[] {
  return rows.filter(({ date }) => date.startsWith(yearMonth));
}

interface NamedQuestion {
  readonly question: string;
  readonly pattern: RegExp;
}

const THEME_QUESTIONS: Record<HolidayThemeSlug, readonly NamedQuestion[]> = {
  thanksgiving: [
    {
      question: "When is the Buffalo Thanksgiving parade?",
      pattern: /\bparade\b/iu,
    },
    {
      question: "When is the turkey trot in Buffalo?",
      pattern: /\bturkey trot\b/iu,
    },
  ],
  christmas: [
    {
      question: "When are the tree lightings in Buffalo?",
      pattern: /\btree lighting/iu,
    },
    {
      question: "Where can you see holiday lights in Buffalo?",
      pattern: /\b(?:light shows?|festival of lights|holiday lights?)\b/iu,
    },
    {
      question: "Where can kids see Santa in Buffalo?",
      pattern: /\bsanta\b/iu,
    },
    {
      question: "Are there holiday markets or craft fairs in Buffalo?",
      pattern:
        /\b(?:market|markt|bazaar|craft (?:fair|show)|christkindl\w*)\b/iu,
    },
  ],
  "tree-lightings": [],
  "holiday-markets": [],
  "holiday-lights": [],
  "santa-and-kids": [],
  "free-holiday-events": [],
  "nutcracker-and-holiday-shows": [
    {
      question: "When is The Nutcracker in Buffalo?",
      pattern: /\bnutcracker\b/iu,
    },
    {
      question: "Where is A Christmas Carol playing in Buffalo?",
      pattern: /\bchristmas carol\b/iu,
    },
  ],
  // newYearsEveAnswers: these questions are about one day.
  "new-years-eve": [],
  "noon-years-eve": [
    {
      question: "Where are the Noon Year's Eve parties in Buffalo?",
      pattern: /./u,
    },
  ],
  hanukkah: [
    {
      question: "Where are the Hanukkah events in Buffalo?",
      pattern: /./u,
    },
  ],
  kwanzaa: [
    {
      question: "Where are the Kwanzaa events in Buffalo?",
      pattern: /./u,
    },
  ],
  "mlk-day": [
    {
      question: "What is happening for MLK Day in Buffalo?",
      pattern: /./u,
    },
  ],
  "valentines-day": [
    {
      question: "What is there to do for Valentine's Day in Buffalo?",
      pattern: /./u,
    },
  ],
  "st-patricks-day": [
    {
      question: "When is the St. Patrick's Day parade in Buffalo?",
      pattern: /\bparade\b/iu,
    },
  ],
  easter: [
    {
      question: "Where are the Easter egg hunts in Buffalo?",
      pattern: /\begg hunts?\b/iu,
    },
  ],
  "dyngus-day": [
    {
      question: "When is the Dyngus Day parade in Buffalo?",
      pattern: /\bparade\b/iu,
    },
  ],
};

function themeAnswers(
  theme: HolidayTheme,
  rows: readonly DatedHolidayEvent[],
  events: readonly PublishedEvent[],
  today: string,
  year: number,
): EventAnswer[] {
  const answers: (EventAnswer | null)[] =
    theme.slug === "new-years-eve" ? newYearsEveAnswers(rows, year) : [];
  for (const { question, pattern } of THEME_QUESTIONS[theme.slug]) {
    const answer = whenAndWhere(theme, pattern, events, today);
    if (answer) {
      answers.push({ question, answer });
    }
  }
  const many = theme.pluralNoun ?? `${theme.noun}s`;
  if (theme.slug === "thanksgiving") {
    const day = thanksgivingDay(year);
    const weekOf = rows.filter(
      ({ date }) => date >= addDays(day, -3) && date <= addDays(day, 3),
    );
    answers.push({
      question: `When is Thanksgiving ${year}?`,
      answer: `Thursday, ${formatBuffaloDate(day, { month: "long", day: "numeric", year: "numeric" })}.${
        weekOf.length > 0
          ? ` ${counted(weekOf.length, "listed event falls", "listed events fall")} within three days of it.`
          : ""
      }`,
    });
  }
  answers.push(
    theme.window.end.year === 1 && theme.window.start.month === 11
      ? countAnswer(
          `How many ${many} are in Buffalo this December?`,
          inMonth(rows, `${year}-12`),
        )
      : countAnswer(`How many ${many} are in Buffalo in ${year}?`, rows),
  );
  if (theme.slug !== "free-holiday-events") {
    answers.push(freeAnswer(`Are there free ${many} in Buffalo?`, rows));
  }
  return answers.filter((answer) => answer !== null);
}

export interface HolidayThemePageModel {
  readonly theme: HolidayTheme;
  readonly year: number;
  readonly path: string;
  readonly count: number;
  readonly indexable: boolean;
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  readonly intro: string;
  readonly groups: readonly EventListGroup[];
  readonly rows: readonly EventListRow[];
  readonly answers: readonly EventAnswer[];
  readonly events: readonly EventNode[];
  readonly series: readonly IndexLink[];
  readonly venues: readonly IndexLink[];
  /** Other themes with a page worth linking: indexable ones. */
  readonly siblings: readonly HolidayThemeLink[];
  readonly updatedAt: string;
}

export function holidayThemeTitle(
  theme: HolidayTheme,
  year: number,
  count: number,
): string {
  const base = `${theme.searchTitle} ${year}`;
  return pageTitle(
    firstFitting([...(count > 0 ? [`${base}: ${count} upcoming`] : []), base]),
  );
}

function holidayIntro(
  rows: readonly DatedHolidayEvent[],
  today: string,
  window: { start: string; end: string },
  noun: string,
  many = `${noun}s`,
): string {
  if (rows.length === 0) {
    const nextStart =
      today > window.end
        ? `${Number(window.start.slice(0, 4)) + 1}${window.start.slice(4)}`
        : window.start;
    const season =
      today < nextStart
        ? `The next listing season starts ${formatBuffaloDate(nextStart, { month: "long", day: "numeric", year: "numeric" })}.`
        : `The listing season runs ${dateRangeLabel(window.start, window.end)}.`;
    return `No upcoming ${many} are listed. ${season} Dates appear here as organizers publish them.`;
  }
  const towns = [
    ...new Set(
      rows.flatMap(({ event }) => {
        const town = venueAddress(
          event.place?.label ?? event.venue,
          event.host,
        ).addressLocality;
        return town ? [town] : [];
      }),
    ),
  ].sort();
  const shownTowns = towns.slice(0, 4);
  const places =
    shownTowns.length > 0
      ? ` Locations include ${listOf([...shownTowns, ...(towns.length > shownTowns.length ? [`${towns.length - shownTowns.length} other towns`] : [])])}.`
      : " Locations are shown where the source names them.";
  const last = rows
    .flatMap(({ event, date }) => [
      date,
      ...event.occurrenceDates.filter(
        (day) => day >= date && day <= window.end,
      ),
      ...(event.rangeEndDate
        ? [event.rangeEndDate < window.end ? event.rangeEndDate : window.end]
        : []),
    ])
    .sort()
    .at(-1)!;
  return `${counted(rows.length, `upcoming ${noun}`, `upcoming ${many}`)} in Buffalo and Western New York, ${dateRangeLabel(rows[0]!.date, last)}.${places}`;
}

/**
 * Entry points share the sitemap's indexability rule. The hub and its themes
 * link in season; a later holiday links whenever it has a page.
 */
export function holidayBrowseLinks(
  events: readonly PublishedEvent[],
  today: string,
): { href: string; label: string }[] {
  const inSeason = isHolidayBrowseSeason(today);
  const themes = summarizeHolidayThemes(events, today)
    .filter(
      (theme) =>
        theme.indexable && (inSeason || !HUB_ORDER.includes(theme.slug)),
    )
    .map((theme) => ({ href: theme.path, label: theme.label }));
  if (!inSeason) {
    return themes;
  }
  const count = seasonalEvents(events, today).reduce(
    (total, section) => total + section.rows.length,
    0,
  );
  if (count === 0) {
    return themes;
  }
  return [
    { href: HOLIDAYS_PATH, label: "Holiday events in Buffalo" },
    ...themes,
  ];
}

export function buildHolidayThemePage(
  theme: HolidayTheme,
  events: readonly PublishedEvent[],
  today: string,
  updatedAt: string,
  hostSlug: HostSlugLookup,
): HolidayThemePageModel {
  const dated = upcomingHolidayEvents(theme, events, today);
  const window = themeWindow(theme, today);
  const year = Number(window.start.slice(0, 4));
  const drop =
    theme.slug === "new-years-eve"
      ? findBallDrop(newYearsEveDay(dated, year))
      : undefined;
  const intro = holidayIntro(
    dated,
    today,
    window,
    theme.noun,
    theme.pluralNoun,
  );
  const range =
    dated.length > 0
      ? dateRangeLabel(dated[0]!.date, dated.at(-1)!.date)
      : dateRangeLabel(window.start, window.end);
  const heading = `${theme.searchTitle} ${year}`;
  return {
    theme,
    year,
    path: holidayThemePath(theme.slug),
    count: dated.length,
    indexable: dated.length >= MIN_INDEXABLE_HOLIDAY_EVENTS,
    title: holidayThemeTitle(theme, year, dated.length),
    heading,
    intro: drop ? `${ballDropSentence(drop)} ${intro}` : intro,
    description: metaDescription(
      `${dated.length > 0 ? `${counted(dated.length, `upcoming ${theme.noun}`, `upcoming ${theme.pluralNoun ?? `${theme.noun}s`}`)} in Buffalo and WNY, ${range}` : `${theme.heading} in Buffalo and WNY`}. ${theme.summary} Dates, venues, and hosts.`,
    ),
    groups: dayGroups(dated, hostSlug),
    rows: dated.map((entry) => holidayRow(entry, hostSlug)),
    answers: themeAnswers(theme, dated, events, today, year),
    events: eventNodes(dated, hostSlug),
    ...topicHubLinks(
      { matches: (event) => isSeasonalThemeEvent(theme, event, today) },
      events,
      today,
    ),
    siblings: summarizeHolidayThemes(events, today).filter(
      (link) => link.slug !== theme.slug && link.indexable,
    ),
    updatedAt,
  };
}

/**
 * Every seasonal event once, under the most specific theme it fits: a
 * Nutcracker is a show before it is a Christmas event. Holidays after the
 * November–January season have their own page and are not listed here.
 */
const HUB_ORDER: readonly HolidayThemeSlug[] = [
  "thanksgiving",
  "noon-years-eve",
  "new-years-eve",
  "hanukkah",
  "kwanzaa",
  "nutcracker-and-holiday-shows",
  "tree-lightings",
  "holiday-markets",
  "holiday-lights",
  "santa-and-kids",
  "christmas",
  "free-holiday-events",
];

export function seasonalEvents(
  events: readonly PublishedEvent[],
  today: string,
): { theme: HolidayTheme; rows: DatedHolidayEvent[] }[] {
  const seen = new Set<string>();
  return HUB_ORDER.map((slug) => {
    const theme = HOLIDAY_THEMES.find((candidate) => candidate.slug === slug)!;
    const rows = upcomingHolidayEvents(theme, events, today).filter(
      ({ event }) => {
        if (seen.has(event.id)) {
          return false;
        }
        seen.add(event.id);
        return true;
      },
    );
    return { theme, rows };
  });
}

export interface HolidayHubPageModel {
  readonly year: number;
  readonly path: string;
  readonly count: number;
  readonly indexable: boolean;
  readonly title: string;
  readonly heading: string;
  readonly description: string;
  readonly intro: string;
  /** Events grouped by their next matching date. */
  readonly groups: readonly EventListGroup[];
  readonly rows: readonly EventListRow[];
  readonly themes: readonly HolidayThemeLink[];
  readonly answers: readonly EventAnswer[];
  readonly events: readonly EventNode[];
  readonly series: readonly IndexLink[];
  readonly venues: readonly IndexLink[];
  readonly updatedAt: string;
}

export function holidayHubTitle(year: number, count: number): string {
  const base = `Holiday Events in Buffalo ${year}`;
  return pageTitle(
    firstFitting([...(count > 0 ? [`${base}: ${count} upcoming`] : []), base]),
  );
}

export function buildHolidayHubPage(
  events: readonly PublishedEvent[],
  today: string,
  updatedAt: string,
  hostSlug: HostSlugLookup,
): HolidayHubPageModel {
  const { year } = holidaySeason(today);
  const sections = seasonalEvents(events, today).filter(
    (section) => section.rows.length > 0,
  );
  const all = sections
    .flatMap((section) => section.rows)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.event.name.localeCompare(b.event.name) ||
        a.event.id.localeCompare(b.event.id),
    );
  const themes = summarizeHolidayThemes(events, today);
  const themeCounts = themes
    .filter((theme) => theme.count > 0 && HUB_ORDER.includes(theme.slug))
    .map((theme) => `${theme.label} (${theme.count})`);
  const answers = [
    today <= `${year}-11-30`
      ? countAnswer(
          `How many holiday events are in Buffalo in November ${year}?`,
          inMonth(all, `${year}-11`),
        )
      : null,
    countAnswer(
      `How many holiday events are in Buffalo this December?`,
      inMonth(all, `${year}-12`),
    ),
    freeAnswer("Are there free holiday events in Buffalo?", all),
  ].filter((answer) => answer !== null);
  const ids = new Set(all.map(({ event }) => event.id));
  return {
    year,
    path: HOLIDAYS_PATH,
    count: all.length,
    indexable: all.length >= MIN_INDEXABLE_HOLIDAY_EVENTS,
    title: holidayHubTitle(year, all.length),
    heading: `Holiday Events in Buffalo ${year}`,
    intro: holidayIntro(all, today, holidaySeason(today), "holiday event"),
    description: metaDescription(
      all.length > 0
        ? `${counted(all.length, "upcoming holiday event")} in Buffalo and WNY: ${listOf(themeCounts)}. Dates, venues, and hosts.`
        : "Holiday events in Buffalo and WNY: Thanksgiving, Christmas and lights, the Nutcracker and holiday shows, and New Year's Eve.",
    ),
    groups: dayGroups(all, hostSlug),
    rows: all.map((entry) => holidayRow(entry, hostSlug)),
    themes,
    answers,
    events: eventNodes(all, hostSlug),
    ...topicHubLinks({ matches: (event) => ids.has(event.id) }, events, today),
    updatedAt,
  };
}

/** The hub and theme pages a sitemap should list: only indexable ones. */
export function indexableHolidayPages(
  events: readonly PublishedEvent[],
  today: string,
  firstSeenAt?: (event: PublishedEvent) => string | undefined,
): { path: string; lastModified: string | undefined }[] {
  const all = seasonalEvents(events, today).flatMap((section) => section.rows);
  const themes = HOLIDAY_THEMES.map((theme) => ({
    theme,
    rows: upcomingHolidayEvents(theme, events, today),
  }));
  return [
    ...(all.length >= MIN_INDEXABLE_HOLIDAY_EVENTS
      ? [
          {
            path: HOLIDAYS_PATH,
            lastModified: newestFirstSeen(all, firstSeenAt),
          },
        ]
      : []),
    ...themes
      .filter(({ rows }) => rows.length >= MIN_INDEXABLE_HOLIDAY_EVENTS)
      .map(({ theme, rows }) => ({
        path: holidayThemePath(theme.slug),
        lastModified: newestFirstSeen(rows, firstSeenAt),
      })),
  ];
}
