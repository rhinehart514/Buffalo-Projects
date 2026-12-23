import type { PublishedEvent } from "./schema";

/**
 * Holiday-season event themes for the /events/holidays pages. Each theme is
 * an explicit keyword rule over what the host published (title, type, and
 * description) plus a date window, so "Christmas in July" or a spring
 * "Thanksgiving" mention never lands on a December page. The window is part
 * of the rule: a theme only claims an event's occurrence inside it.
 *
 * Generic "holiday" wording counts only in the title or source category.
 * Descriptions need a named holiday or an explicit activity such as a holiday
 * market; closure and skipped-date sentences do not supply holiday evidence.
 *
 * Slugs stay stable across years and every theme is prerendered, even empty.
 * holidayPages.ts shares the three-upcoming-event threshold between metadata,
 * sibling links and the sitemap. Empty pages name their next listing season;
 * browse links run October–January 6 so pages can be found before November.
 *
 * Winter and spring holidays (MLK Day through Dyngus Day) fall after that
 * season. Each opens by itself once three events are posted, stays off the
 * holiday-season hub list, and matches on title or source category only.
 */
export const HOLIDAY_THEME_SLUGS = [
  "thanksgiving",
  "christmas",
  "tree-lightings",
  "holiday-markets",
  "holiday-lights",
  "santa-and-kids",
  "nutcracker-and-holiday-shows",
  "new-years-eve",
  "noon-years-eve",
  "hanukkah",
  "kwanzaa",
  "free-holiday-events",
  "mlk-day",
  "valentines-day",
  "st-patricks-day",
  "easter",
  "dyngus-day",
] as const;

export type HolidayThemeSlug = (typeof HOLIDAY_THEME_SLUGS)[number];

export type HolidayEventInput = Pick<
  PublishedEvent,
  "name" | "type" | "description" | "admission"
>;

export interface HolidayTheme {
  readonly slug: HolidayThemeSlug;
  /** Short chip label. */
  readonly label: string;
  /** Plural noun phrase for headings: "Thanksgiving events". */
  readonly heading: string;
  /** Singular noun for counts and questions: "Thanksgiving event". */
  readonly noun: string;
  readonly pluralNoun?: string;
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

/** Ignore sentences about closures or skipped dates, not the event itself. */
function eventDescription(event: HolidayEventInput): string {
  return (event.description ?? "")
    .split(/[.!?;\n]/u)
    .filter(
      (sentence) =>
        !/\b(?:closed|closures?|except|no (?:session|storytime|class)|coming down just after)\b/iu.test(
          sentence,
        ),
    )
    .join(". ");
}

function anyField(pattern: RegExp, event: HolidayEventInput): boolean {
  return titleOrType(pattern, event) || has(pattern, eventDescription(event));
}

const THANKSGIVING =
  /\b(?:thanksgiving|friendsgiving|turkey trots?|gobble wobble)\b/iu;

/** Unmistakably Christmas wherever it appears. */
const CHRISTMAS_STRONG =
  /\b(?:christmas|xmas|tree lightings?|christkindl(?:markt)?|festival of lights|holiday lights?|caroling|carolers|jingle bells?|mrs\.? claus)\b/iu;
/** Holiday wording that names the season: title or type only. */
const HOLIDAY_GENERIC =
  /\b(?:holiday|holidays|yuletide|yule|noel|holiday (?:market|bazaar|fair|craft (?:fair|show)))\b/iu;
const HOLIDAY_ACTIVITY =
  /\bholiday (?:markets?|bazaar|craft (?:fair|show)|celebration|program|concert|show|party|story ?time|toy drive)\b|\bcelebrate (?:the )?holidays\b/iu;
const NOT_HOLIDAY =
  /\b(?:christmas|xmas) in (?:june|july|august)\b|\bpre-holiday\b|\bthrough the holidays\b|\bholiday (?:hours|closure|closing|schedule)\b|\bclosed for\b|\bhalloween\b/iu;

const SHOW_TITLE =
  /\b(?:nutcracker|(?:a )?christmas carol|scrooge|messiah|it'?s a wonderful life|white christmas|elf the musical|the grinch|miracle on 34th street|black nativity|christmas story)\b/iu;
const PERFORMANCE =
  /\b(?:concerts?|shows?|performances?|musicals?|theat(?:re|er)|plays?|ballet|dance performance|symphony|orchestra|pops|choirs?|chorus|chorale|comedy|recitals?|sing-?alongs?|films?|movies?|screenings?|special)\b/iu;

const NEW_YEARS_EVE =
  /\b(?:new year[’']?s[’']? eve|nye|new year[’']?s[’']? (?:day|party|bash|celebration|countdown|gala)|new year celebration|ring in the new year|ball ?drop|first night)\b/iu;
/** The daytime countdown for children; hosts often quote the "Noon". */
const NOON_YEARS_EVE = /\bnoon["“”'’]? year(?:[’']?s)?\b/iu;
const OTHER_NEW_YEAR =
  /\b(?:lunar|chinese|jewish|persian|tibetan|vietnamese) new year\b|\brosh hashanah\b|\bnowruz\b|\btet\b/iu;

const MLK_DAY = /\b(?:martin luther king|mlk)\b/iu;
const VALENTINES = /\b(?:valentine|galentine)(?:[’']?s)?\b/iu;
const ST_PATRICKS =
  /\b(?:st\.?|saint) (?:patrick|patty|paddy)[’']?s (?:day|parade|party|weekend|celebration)\b|\bshamrock run\b/iu;
const EASTER = /\beaster\b(?! seals)|\begg hunts?\b/iu;
const DYNGUS = /\bdyngus\b/iu;

const HANUKKAH =
  /\b(?:hanukk?ah|chanukk?ah|menorah lighting|latke (?:party|fest|festival))\b/iu;
const KWANZAA = /\bkwanzaa\b/iu;
const TREE_LIGHTING =
  /\b(?:tree[- ]lightings?|lighting (?:of )?the (?:christmas )?tree)\b/iu;
const MARKET =
  /\b(?:markets?|markt|bazaar|craft (?:fairs?|shows?)|christkindl(?:markt)?)\b/iu;
const HOLIDAY_LIGHTS =
  /\b(?:(?:christmas|holiday|xmas) (?:lights?|light displays?|light shows?)|festival of lights)\b/iu;
const SANTA =
  /\b(?:santa(?: claus)?(?! (?:cruz|monica|fe)\b)|mrs\.? claus)\b/iu;
const SANTA_VISIT =
  /\b(?:(?:meet|visit|photos?|pictures?|breakfast|brunch|letters?|stories|storytime|lunch|dinner)(?: (?:and greet|a|from|to|with))? santa(?: claus)?|santa(?: claus)?(?:'s|’s)? (?:visit|arrival|storytime|photos?|workshop))\b/iu;
const KIDS =
  /\b(?:kids?|children'?s?|famil(?:y|ies)|preschool|story ?time|all ages)\b/iu;

function isThanksgiving(event: HolidayEventInput): boolean {
  return anyField(THANKSGIVING, event);
}

function isChristmasSeason(event: HolidayEventInput): boolean {
  if (titleOrType(NOT_HOLIDAY, event)) {
    return false;
  }
  return (
    anyField(CHRISTMAS_STRONG, event) ||
    anyField(SANTA, event) ||
    titleOrType(HOLIDAY_GENERIC, event) ||
    anyField(HOLIDAY_ACTIVITY, event)
  );
}

function isNewYearsEve(event: HolidayEventInput): boolean {
  return (
    // A description can mention it in passing: "New Year's Eve party crackers"
    // at a craft table, or a package for two nights listed on their own.
    (titleOrType(NEW_YEARS_EVE, event) || titleOrType(NOON_YEARS_EVE, event)) &&
    !anyField(OTHER_NEW_YEAR, event)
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
    label: "Christmas & holidays",
    heading: "Christmas and holiday events",
    noun: "Christmas and holiday event",
    searchTitle: "Christmas Events in Buffalo, NY",
    summary:
      "Tree lightings, light shows, Santa visits, holiday markets and craft fairs, and other Christmas-season events.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    // A Thanksgiving event that says "holiday" belongs to Thanksgiving.
    matches: (event) =>
      isChristmasSeason(event) &&
      !isThanksgiving(event) &&
      !anyField(HANUKKAH, event) &&
      !anyField(KWANZAA, event),
  },
  {
    slug: "tree-lightings",
    label: "Tree lightings",
    heading: "Tree lighting events",
    noun: "tree lighting event",
    searchTitle: "Tree Lightings in Buffalo, NY",
    summary:
      "Events whose title, description or source category names a tree lighting.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    matches: (event) => anyField(TREE_LIGHTING, event),
  },
  {
    slug: "holiday-markets",
    label: "Holiday markets & craft fairs",
    heading: "Holiday markets and craft fairs",
    noun: "holiday market or craft fair",
    pluralNoun: "holiday markets and craft fairs",
    searchTitle: "Holiday Markets & Craft Fairs in Buffalo",
    summary:
      "Markets, bazaars and craft fairs that organizers explicitly tie to the holiday season.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    matches: (event) => isChristmasSeason(event) && anyField(MARKET, event),
  },
  {
    slug: "holiday-lights",
    label: "Holiday lights",
    heading: "Holiday lights displays",
    noun: "holiday lights display",
    searchTitle: "Holiday Lights Displays in Buffalo, NY",
    summary:
      "Christmas and holiday light displays and festivals of lights named by their organizers.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    matches: (event) => anyField(HOLIDAY_LIGHTS, event),
  },
  {
    slug: "santa-and-kids",
    label: "Santa & kids",
    heading: "Santa visits and kids’ holiday events",
    noun: "Santa visit or kids’ holiday event",
    pluralNoun: "Santa visits and kids’ holiday events",
    searchTitle: "Santa & Kids’ Holiday Events in Buffalo",
    summary:
      "Santa visits and holiday programs described as being for children or families.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    matches: (event) =>
      titleOrType(SANTA, event) ||
      anyField(SANTA_VISIT, event) ||
      (isChristmasSeason(event) && anyField(KIDS, event)),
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
    searchTitle: "Things to Do on New Year's Eve in Buffalo",
    summary:
      "The ball drop, parties, concerts, and daytime Noon Year's Eve countdowns for kids.",
    // Earlier "NYE run" concerts are not New Year's Eve plans.
    window: {
      start: { year: 0, month: 12, day: 30 },
      end: { year: 1, month: 1, day: 1 },
    },
    matches: isNewYearsEve,
  },
  {
    slug: "noon-years-eve",
    label: "Noon Year's Eve & kids",
    heading: "Noon Year's Eve and kids’ New Year's events",
    noun: "Noon Year's Eve or kids’ New Year's event",
    pluralNoun: "Noon Year's Eve and kids’ New Year's events",
    searchTitle: "Noon Year's Eve & Kids’ Events in Buffalo",
    summary:
      "Noon Year's Eve countdowns and New Year's Eve programs described as being for children or families.",
    window: {
      start: { year: 0, month: 12, day: 26 },
      end: { year: 1, month: 1, day: 1 },
    },
    matches: (event) =>
      anyField(NOON_YEARS_EVE, event) ||
      (isNewYearsEve(event) && anyField(KIDS, event)),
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
  {
    slug: "free-holiday-events",
    label: "Free holiday events",
    heading: "Free holiday events",
    noun: "free holiday event",
    searchTitle: "Free Holiday Events in Buffalo, NY",
    summary:
      "Holiday-season events whose source explicitly states that admission is free.",
    window: {
      start: { year: 0, month: 11, day: 1 },
      end: { year: 1, month: 1, day: 6 },
    },
    matches: (event) =>
      event.admission === "free" &&
      (isThanksgiving(event) ||
        isChristmasSeason(event) ||
        titleOrType(SHOW_TITLE, event) ||
        anyField(HANUKKAH, event) ||
        anyField(KWANZAA, event) ||
        isNewYearsEve(event)),
  },
  {
    slug: "mlk-day",
    label: "MLK Day",
    heading: "MLK Day events",
    noun: "MLK Day event",
    searchTitle: "MLK Day Events in Buffalo",
    summary:
      "Martin Luther King Jr. Day celebrations, concerts, resource fairs, and days of service.",
    window: {
      start: { year: 1, month: 1, day: 2 },
      end: { year: 1, month: 1, day: 31 },
    },
    matches: (event) => titleOrType(MLK_DAY, event),
  },
  {
    slug: "valentines-day",
    label: "Valentine's Day",
    heading: "Valentine's Day events",
    noun: "Valentine's Day event",
    searchTitle: "Valentine's Day Events in Buffalo",
    summary:
      "Valentine's and Galentine's dinners, shows, classes, and family crafts.",
    window: {
      start: { year: 1, month: 2, day: 1 },
      end: { year: 1, month: 2, day: 20 },
    },
    matches: (event) => titleOrType(VALENTINES, event),
  },
  {
    slug: "st-patricks-day",
    label: "St. Patrick's Day",
    heading: "St. Patrick's Day events",
    noun: "St. Patrick's Day event",
    searchTitle: "St. Patrick's Day Events in Buffalo",
    summary: "St. Patrick's Day parades, runs, parties, and family events.",
    window: {
      start: { year: 1, month: 3, day: 1 },
      end: { year: 1, month: 3, day: 31 },
    },
    matches: (event) => titleOrType(ST_PATRICKS, event),
  },
  {
    slug: "easter",
    label: "Easter",
    heading: "Easter events",
    noun: "Easter event",
    searchTitle: "Easter Events in Buffalo",
    summary: "Egg hunts, Easter Bunny visits, brunches, and family events.",
    window: {
      start: { year: 1, month: 3, day: 1 },
      end: { year: 1, month: 4, day: 30 },
    },
    matches: (event) => titleOrType(EASTER, event),
  },
  {
    slug: "dyngus-day",
    label: "Dyngus Day",
    heading: "Dyngus Day events",
    noun: "Dyngus Day event",
    searchTitle: "Dyngus Day Events in Buffalo",
    summary: "Dyngus Day parades, polka parties, and celebrations.",
    window: {
      start: { year: 1, month: 3, day: 1 },
      end: { year: 1, month: 4, day: 30 },
    },
    matches: (event) => titleOrType(DYNGUS, event),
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

export function isHolidayBrowseSeason(today: string): boolean {
  const monthDay = today.slice(5);
  return monthDay >= "10-01" || monthDay <= "01-06";
}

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

/**
 * The theme's window in the season `today` belongs to. A later holiday keeps
 * its window until that window ends, past the season's January 6.
 */
export function themeWindow(
  theme: HolidayTheme,
  today: string,
): { start: string; end: string } {
  const lastYear = Number(today.slice(0, 4)) - 1;
  const year =
    today <= isoDay(lastYear + theme.window.end.year, theme.window.end)
      ? lastYear
      : holidaySeason(today).year;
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
