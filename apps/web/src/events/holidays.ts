import type { PublishedEvent } from "./schema";

/**
 * Holiday-season event themes for the /events/holidays pages. Each theme is
 * an explicit keyword rule over what the host published (title, type, and
 * description) plus a date window, so "Christmas in July" or a spring
 * "Thanksgiving" mention never lands on a December page. The window is part
 * of the rule: a theme only claims an event's occurrence inside it.
 *
 * Generic "holiday" wording counts only in the title or type, never in a
 * description, where it is usually incidental ("closed for the holidays").
 */
export const HOLIDAY_THEME_SLUGS = [
  "thanksgiving",
  "christmas",
  "nutcracker-and-holiday-shows",
  "new-years-eve",
  "hanukkah",
  "kwanzaa",
] as const;

export type HolidayThemeSlug = (typeof HOLIDAY_THEME_SLUGS)[number];

export type HolidayEventInput = Pick<
  PublishedEvent,
  "name" | "type" | "description"
>;

export interface HolidayTheme {
  readonly slug: HolidayThemeSlug;
  /** Short chip label. */
  readonly label: string;
  /** Plural noun phrase for headings: "Thanksgiving events". */
  readonly heading: string;
  /** Singular noun for counts and questions: "Thanksgiving event". */
  readonly noun: string;
  /** Search title before the year and count: "Thanksgiving Events in Buffalo". */
  readonly searchTitle: string;
  /** One sentence on what the page lists. */
  readonly summary: string;
  /** First and last day (inclusive) the theme claims, as month-day offsets. */
  readonly window: { readonly start: MonthDay; readonly end: MonthDay };
  readonly matches: (event: HolidayEventInput) => boolean;
}

/** A calendar day in the season: `year` 0 is the season year, 1 the next. */
interface MonthDay {
  readonly year: 0 | 1;
  readonly month: number;
  readonly day: number;
}

const has = (pattern: RegExp, value: string | null | undefined) =>
  Boolean(value) && pattern.test(value!);

function titleOrType(pattern: RegExp, event: HolidayEventInput): boolean {
  return has(pattern, event.name) || has(pattern, event.type);
}

function anyField(pattern: RegExp, event: HolidayEventInput): boolean {
  return titleOrType(pattern, event) || has(pattern, event.description);
}

const THANKSGIVING =
  /\b(?:thanksgiving|friendsgiving|turkey trots?|gobble wobble)\b/iu;

/** Unmistakably Christmas wherever it appears. */
const CHRISTMAS_STRONG =
  /\b(?:christmas|xmas|santa(?: claus)?|tree lightings?|christkindl(?:markt)?|festival of lights|holiday lights?|light shows?|winter wonderland|ugly sweater|caroling|carolers|jingle bells?|sleigh rides?|reindeer|gingerbread house|north pole|mrs\.? claus)\b/iu;
/** Holiday wording that names the season: title or type only. */
const HOLIDAY_GENERIC =
  /\b(?:holiday|holidays|yuletide|yule|noel|winterfest|winter festival|holiday (?:market|bazaar|fair|craft (?:fair|show)))\b/iu;
const NOT_HOLIDAY =
  /\b(?:christmas|xmas) in (?:june|july|august)\b|\bpre-holiday\b|\bthrough the holidays\b|\bholiday (?:hours|closure|closing|schedule)\b|\bclosed for\b|\bhalloween\b/iu;

const SHOW_TITLE =
  /\b(?:nutcracker|(?:a )?christmas carol|scrooge|messiah|it'?s a wonderful life|white christmas|elf the musical|the grinch|miracle on 34th street|black nativity|christmas story)\b/iu;
const PERFORMANCE =
  /\b(?:concerts?|shows?|performances?|musicals?|theat(?:re|er)|plays?|ballet|dance performance|symphony|orchestra|pops|choirs?|chorus|chorale|comedy|recitals?|sing-?alongs?|films?|movies?|screenings?|special)\b/iu;

const NEW_YEARS_EVE =
  /\b(?:new year'?s'? eve|noon year'?s'? eve|nye|new year'?s'? (?:day|party|bash|celebration|countdown|gala)|ring in the new year|ball drop|first night)\b/iu;
const OTHER_NEW_YEAR =
  /\b(?:lunar|chinese|jewish|persian|tibetan|vietnamese) new year\b|\brosh hashanah\b|\bnowruz\b|\btet\b/iu;

const HANUKKAH =
  /\b(?:hanukk?ah|chanukk?ah|menorah lighting|latke (?:party|fest|festival))\b/iu;
const KWANZAA = /\bkwanzaa\b/iu;

function isThanksgiving(event: HolidayEventInput): boolean {
  return anyField(THANKSGIVING, event);
}

function isChristmasSeason(event: HolidayEventInput): boolean {
  if (titleOrType(NOT_HOLIDAY, event)) {
    return false;
  }
  return (
    anyField(CHRISTMAS_STRONG, event) || titleOrType(HOLIDAY_GENERIC, event)
  );
}

export const HOLIDAY_THEMES: readonly HolidayTheme[] = [
  {
    slug: "thanksgiving",
    label: "Thanksgiving",
    heading: "Thanksgiving events",
    noun: "Thanksgiving event",
    searchTitle: "Thanksgiving Events in Buffalo",
    summary:
      "Turkey trots, parades, Thanksgiving crafts, story times, and cooking demos the hosts tie to Thanksgiving.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 0, month: 11, day: 30 },
    },
    matches: isThanksgiving,
  },
  {
    slug: "christmas",
    label: "Christmas & lights",
    heading: "Christmas and holiday events",
    noun: "Christmas and holiday event",
    searchTitle: "Christmas Events & Lights in Buffalo",
    summary:
      "Tree lightings, light shows, Santa visits, holiday markets and craft fairs, and other Christmas-season events.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    // A Thanksgiving event that says "holiday" belongs to Thanksgiving.
    matches: (event) => isChristmasSeason(event) && !isThanksgiving(event),
  },
  {
    slug: "nutcracker-and-holiday-shows",
    label: "Nutcracker & shows",
    heading: "Nutcracker and holiday shows",
    noun: "Nutcracker and holiday show",
    searchTitle: "Nutcracker & Holiday Shows in Buffalo",
    summary:
      "The Nutcracker, A Christmas Carol, holiday concerts and pops, and other seasonal stage shows.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    matches: (event) =>
      titleOrType(SHOW_TITLE, event) ||
      (isChristmasSeason(event) &&
        !isThanksgiving(event) &&
        titleOrType(PERFORMANCE, event)),
  },
  {
    slug: "new-years-eve",
    label: "New Year's Eve",
    heading: "New Year's Eve events",
    noun: "New Year's Eve event",
    searchTitle: "New Year's Eve Events in Buffalo",
    summary:
      "New Year's Eve parties, countdowns, family Noon Year's Eve events, and New Year's Day celebrations.",
    window: {
      start: { year: 0, month: 12, day: 26 },
      end: { year: 1, month: 1, day: 1 },
    },
    matches: (event) =>
      anyField(NEW_YEARS_EVE, event) && !anyField(OTHER_NEW_YEAR, event),
  },
  {
    slug: "hanukkah",
    label: "Hanukkah",
    heading: "Hanukkah events",
    noun: "Hanukkah event",
    searchTitle: "Hanukkah Events in Buffalo",
    summary: "Menorah lightings, latke parties, and Hanukkah celebrations.",
    window: {
      start: { year: 0, month: 11, day: 15 },
      end: { year: 1, month: 1, day: 3 },
    },
    matches: (event) => anyField(HANUKKAH, event),
  },
  {
    slug: "kwanzaa",
    label: "Kwanzaa",
    heading: "Kwanzaa events",
    noun: "Kwanzaa event",
    searchTitle: "Kwanzaa Events in Buffalo",
    summary: "Kwanzaa celebrations and programs.",
    window: {
      start: { year: 0, month: 12, day: 15 },
      end: { year: 1, month: 1, day: 2 },
    },
    matches: (event) => anyField(KWANZAA, event),
  },
];

export function findHolidayTheme(slug: string): HolidayTheme | null {
  return HOLIDAY_THEMES.find((theme) => theme.slug === slug) ?? null;
}

export const HOLIDAYS_PATH = "/events/holidays";

export function holidayThemePath(slug: HolidayThemeSlug): string {
  return `${HOLIDAYS_PATH}/${slug}`;
}

/** A theme page is indexed, and linked from the hub, at this many events. */
export const MIN_INDEXABLE_HOLIDAY_EVENTS = 3;

function isoDay(year: number, { month, day }: MonthDay): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * The holiday season `today` belongs to: November 1 through January 6. From
 * January 7 on, the next one. The year names the season ("2026" runs into
 * January 2027).
 */
export function holidaySeason(today: string): {
  year: number;
  start: string;
  end: string;
} {
  const year = Number(today.slice(0, 4));
  const seasonYear = today <= `${year}-01-06` ? year - 1 : year;
  return {
    year: seasonYear,
    start: `${seasonYear}-11-01`,
    end: `${seasonYear + 1}-01-06`,
  };
}

/** The theme's window in the season `today` belongs to. */
export function themeWindow(
  theme: HolidayTheme,
  today: string,
): { start: string; end: string } {
  const { year } = holidaySeason(today);
  return {
    start: isoDay(year + theme.window.start.year, theme.window.start),
    end: isoDay(year + theme.window.end.year, theme.window.end),
  };
}

/**
 * The first day an event is on within [from, end], or null. A multi-day run
 * that began before `from` lists on `from`.
 */
export function occurrenceWithin(
  event: Pick<PublishedEvent, "occurrenceDates" | "rangeEndDate">,
  from: string,
  end: string,
): string | null {
  for (const date of event.occurrenceDates) {
    if (date > end) {
      return null;
    }
    if (date >= from) {
      return date;
    }
    if (event.rangeEndDate !== null && event.rangeEndDate >= from) {
      return from;
    }
  }
  return null;
}

export interface DatedHolidayEvent {
  readonly event: PublishedEvent;
  readonly date: string;
}

function byDateThenName(a: DatedHolidayEvent, b: DatedHolidayEvent): number {
  return (
    a.date.localeCompare(b.date) ||
    a.event.name.localeCompare(b.event.name) ||
    a.event.id.localeCompare(b.event.id)
  );
}

/** Upcoming events in a theme: one row per event, at its next date in the window. */
export function upcomingHolidayEvents(
  theme: HolidayTheme,
  events: readonly PublishedEvent[],
  today: string,
): DatedHolidayEvent[] {
  const window = themeWindow(theme, today);
  const from = today > window.start ? today : window.start;
  if (from > window.end) {
    return [];
  }
  return events
    .filter((event) => theme.matches(event))
    .flatMap((event) => {
      const date = occurrenceWithin(event, from, window.end);
      return date ? [{ event, date }] : [];
    })
    .sort(byDateThenName);
}

/** Whether an event belongs to the theme in this season, at any date in the window. */
export function isSeasonalThemeEvent(
  theme: HolidayTheme,
  event: PublishedEvent,
  today: string,
): boolean {
  const window = themeWindow(theme, today);
  return (
    theme.matches(event) &&
    occurrenceWithin(event, window.start, window.end) !== null
  );
}
