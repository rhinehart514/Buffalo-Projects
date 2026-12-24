// Reads the time and event-topic words of a plain request as filters. Shared
// by find_what_matters and /api/map/search, so both mean the same dates.

import type { PublicMapItem, PublicMapLayer } from "./types";

import { EVENT_TOPIC_WORDS, topicsNamedIn } from "@/events/topicWords";
import { noun } from "@/lib/counted";
import { addDays, weekStart } from "@/time/buffaloDate";

/** A date window read from time words such as "this week" or "tonight". */
export interface RequestWindow {
  readonly from: string;
  readonly to: string;
  readonly label: string;
}

const SPAN_COUNTS = new Map([
  ["a", 1],
  ["one", 1],
  ["couple", 2],
  ["two", 2],
  ["few", 3],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["eight", 8],
]);
const SPAN_DAYS = new Map([
  ["day", 1],
  ["week", 7],
  ["month", 30],
]);

/**
 * "the next two weeks", "next 10 days", "the coming few weeks": a span that
 * starts today. Before this, "the next two weeks" was read as a place and
 * the search answered nothing (12/17, a first-time agent's run). "next week"
 * with no count is the calendar week after this one, below.
 */
const NEXT_SPAN =
  /\b(?:(?:in|over|within|for|during)\s+)?(?:the\s+)?(?:next|coming|upcoming)\s+(\d{1,2}|a|one|couple|two|few|three|four|five|six|eight)\s+(?:of\s+)?(day|week|month)s?\b/u;

function nextSpan(text: string, today: string): RequestWindow | null {
  const match = NEXT_SPAN.exec(text);
  const count = match?.[1];
  const unit = match?.[2];
  if (!match || !count || !unit) {
    return null;
  }
  const n = SPAN_COUNTS.get(count) ?? Number(count);
  const days = n * (SPAN_DAYS.get(unit) ?? 1);
  if (!Number.isInteger(days) || days < 1 || days > 366) {
    return null;
  }
  return {
    from: today,
    to: addDays(today, days),
    label: `the next ${count} ${noun(n, unit)}`,
  };
}

const TIME_PHRASES: ReadonlyArray<
  readonly [RegExp, string, (today: string) => { from: string; to: string }]
> = [
  [/\b(?:this\s+)?weekend\b/u, "this weekend", weekendOf],
  [
    /\bnext\s+week\b/u,
    "next week",
    (today) => {
      const start = addDays(weekStart(today), 7);
      return { from: start, to: addDays(start, 6) };
    },
  ],
  [
    /\b(?:this\s+week|this\s+coming\s+week|the\s+next\s+(?:7|seven)\s+days)\b/u,
    "this week",
    (today) => ({
      from: today,
      to: addDays(today, 6),
    }),
  ],
  [
    /\b(?:tonight|today|this\s+evening)\b/u,
    "today",
    (today) => ({
      from: today,
      to: today,
    }),
  ],
  [
    /\btomorrow(?:\s+night)?\b/u,
    "tomorrow",
    (today) => ({
      from: addDays(today, 1),
      to: addDays(today, 1),
    }),
  ],
  [
    /\bnext\s+month\b/u,
    "next month",
    (today) => {
      const [year = 0, month = 1] = today.split("-").map(Number);
      return { from: isoDay(year, month, 1), to: isoDay(year, month + 1, 0) };
    },
  ],
  [
    /\bthis\s+month\b/u,
    "this month",
    (today) => {
      const [year = 0, month = 1] = today.split("-").map(Number);
      const next = new Date(Date.UTC(year, month, 1))
        .toISOString()
        .slice(0, 10);
      return { from: today, to: addDays(next, -1) };
    },
  ],
];

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

/**
 * "in January", "January 5", "Jan 5 to 8", "by March 1", "June 2027". "may"
 * and "march" are also plain words, so those two need a word like "in" before
 * them or a day after.
 */
const MONTH_PHRASE =
  /\b(?:(in|on|during|for|by|before|until|this|next|early|late|mid|from|starting)[\s-]+)?(?:(?:early|late|mid)[\s-]+)?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b\.?(?:\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!\s*(?:am|pm|:))(?:\s*(?:-|–|to|through)\s*(\d{1,2})(?:st|nd|rd|th)?\b)?)?(?:,?\s+(20\d{2})\b)?/u;
const PLAIN_WORD_MONTHS = new Set(["may", "march", "mar"]);

function isoDay(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/** The next time that month (or day in it) comes round, unless a year is given. */
function monthWindow(
  text: string,
  today: string,
): { window: RequestWindow; words: string } | null {
  const match = MONTH_PHRASE.exec(text);
  const name = match?.[2];
  if (!match || !name) {
    return null;
  }
  const [words, lead, , firstDay, lastDay, statedYear] = match;
  if (PLAIN_WORD_MONTHS.has(name) && !lead && !firstDay) {
    return null;
  }
  const month = MONTHS.findIndex((full) => full.startsWith(name.slice(0, 3)));
  const first = firstDay ? Number(firstDay) : 1;
  const last = lastDay ? Number(lastDay) : firstDay ? first : null;
  const span = (year: number) => ({
    from: isoDay(year, month, first),
    to: last === null ? isoDay(year, month + 1, 0) : isoDay(year, month, last),
  });
  const thisYear = Number(today.slice(0, 4));
  let { from, to } = span(statedYear ? Number(statedYear) : thisYear);
  if (!statedYear && to < today) {
    ({ from, to } = span(thisYear + 1));
  }
  if (lead === "by" || lead === "before" || lead === "until") {
    // "before January" ends the day before it starts; "by January 5" ends then.
    to = lead === "before" || !firstDay ? addDays(from, -1) : from;
    from = today;
  } else if (lead === "from" || lead === "starting") {
    to =
      last !== null && lastDay
        ? to
        : isoDay(Number(to.slice(0, 4)), month + 1, 0);
  }
  from = from < today ? today : from;
  const title = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
  return {
    window: {
      from,
      to,
      label: words.trim().replace(name, title),
    },
    words,
  };
}

/** Holidays people name in place of a date. */
const HOLIDAYS: ReadonlyArray<readonly [RegExp, string, number, number]> = [
  [/\bnew year'?s eve\b|\bnye\b/u, "New Year's Eve", 11, 31],
  [/\bnew year'?s(?: day)?\b/u, "New Year's Day", 0, 1],
  [/\bchristmas eve\b/u, "Christmas Eve", 11, 24],
  [/\bchristmas day\b/u, "Christmas Day", 11, 25],
  [/\bhalloween\b/u, "Halloween", 9, 31],
  [/\bvalentine'?s(?: day)?\b/u, "Valentine's Day", 1, 14],
];

function holidayWindow(
  text: string,
  today: string,
): { window: RequestWindow; words: string } | null {
  for (const [pattern, label, month, day] of HOLIDAYS) {
    const words = pattern.exec(text)?.[0];
    if (words) {
      const year = Number(today.slice(0, 4));
      const thisYears = isoDay(year, month, day);
      const date = thisYears < today ? isoDay(year + 1, month, day) : thisYears;
      return { window: { from: date, to: date, label }, words };
    }
  }
  return null;
}

const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
/** One coming day. "Fridays" and "First Friday" name a series, not a date. */
const WEEKDAY =
  /(?<!\b(?:first|second|third|last|good|black|every)\s)\b(?:(?:on|this|next)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+(?:morning|afternoon|evening|night))?\b/u;

function weekdayWindow(
  text: string,
  today: string,
): { window: RequestWindow; words: string } | null {
  const match = WEEKDAY.exec(text);
  const day = WEEKDAYS.findIndex((name) => name === match?.[1]);
  if (!match || day < 0) {
    return null;
  }
  const thisWeeks = addDays(weekStart(today), day);
  const date = thisWeeks < today ? addDays(thisWeeks, 7) : thisWeeks;
  return {
    window: { from: date, to: date, label: match[0].trim() },
    words: match[0],
  };
}

/** Saturday and Sunday of this weekend; Sunday alone on a Sunday. */
function weekendOf(today: string): { from: string; to: string } {
  const monday = weekStart(today);
  const saturday = addDays(monday, 5);
  return { from: today > saturday ? today : saturday, to: addDays(monday, 6) };
}

/**
 * "next weekend" as the one after this. `readTime` takes it for this weekend,
 * which find_what_matters still answers with, so the map reads it first.
 */
export function readNextWeekend(
  request: string,
  today: string,
): { window: RequestWindow; rest: string } | null {
  const rest = request.replace(/\bnext\s+weekend\b/iu, " ");
  if (rest === request) {
    return null;
  }
  const saturday = addDays(weekStart(today), 12);
  return {
    window: { from: saturday, to: addDays(saturday, 1), label: "next weekend" },
    rest,
  };
}

function spanOf(one: RequestWindow, other: RequestWindow): RequestWindow {
  const [sooner, later] = one.from <= other.from ? [one, other] : [other, one];
  return {
    from: sooner.from,
    to: sooner.to > later.to ? sooner.to : later.to,
    label: `${sooner.label} or ${later.label}`,
  };
}

/** Words that ask for events in general, not a topic or a required term. */
const EVENT_NOUNS =
  /\b(?:events?|meetups?|meet-ups?|happenings?|things to do|stuff to do|going on|happening)\b/gu;
/** "where can I meet other founders" asks for events without saying so. */
const MEET_WORDS = /\b(?:meet|meeting up|network with|hang ?out)\b/u;
/** The words around such a request, none of which an event must contain. */
const ASKING_WORDS =
  /\b(?:where|what's|whats|what|who|which|how|can|could|do|is|are|there|i|we|my|me|to|go|going|attend|find|show|see|any|some|other|new|local|good|best|people|folks|meet|meeting up|network with|hang ?out|with|upcoming|about|for)\b/gu;
/** Kinds of event: naming one asks for events, as "events" does. */
const EVENT_KINDS =
  /\b(?:hackathons?|workshops?|concerts?|festivals?|lectures?|mixers?|fairs?|activities|open mics?|pitch (?:nights?|competitions?|events?))\b/u;
/**
 * Words with a topic that still name something narrower. They stay required,
 * so a request for a hackathon is not answered with any tech event as if it
 * were one; when none is listed, `easier` offers the topic and says so.
 */
const NARROW_WORDS = /\b(?:hackathons?|pitch|makerspace|open mics?)\b/gu;
const JOB_WORDS =
  /\b(?:jobs?|roles?|hiring|careers? at|positions?|openings?)\b/u;
const REGION_WORDS =
  /\b(?:in|near|around|across)?\s*(?:buffalo|wny|western new york|erie county)\b/gu;

export interface ParsedRequest {
  /** What is left for the term search once time and topic words are read. */
  readonly query: string;
  readonly window: RequestWindow | null;
  readonly topics: readonly string[];
  readonly eventsOnly: boolean;
  /** "startup or tech": an event in one topic is enough. */
  readonly anyTopic: boolean;
}

/** Stands where a time phrase was, so two joined by "or" are seen as one ask. */
const TIME_MARK = "\u0001";
const JOINED_TIMES = new RegExp(
  `${TIME_MARK}\\s*(?:or|and)\\s*${TIME_MARK}`,
  "u",
);

/**
 * The date window a request names, and the request without those words. Two
 * joined by "or" ("this weekend or next week") run from the first to the last.
 */
export function readTime(
  request: string,
  today: string,
): { window: RequestWindow | null; rest: string } {
  let rest = ` ${request.toLocaleLowerCase().replaceAll("’", "'")} `;
  const windows: RequestWindow[] = [];
  const span = nextSpan(rest, today);
  if (span) {
    windows.push(span);
  }
  rest = rest.replace(NEXT_SPAN, ` ${TIME_MARK} `);
  for (const [pattern, label, range] of TIME_PHRASES) {
    if (pattern.test(rest)) {
      windows.push({ ...range(today), label });
      rest = rest.replace(pattern, ` ${TIME_MARK} `);
    }
  }
  for (const read of [holidayWindow, monthWindow, weekdayWindow]) {
    const found = read(rest, today);
    if (found) {
      windows.push(found.window);
      rest = rest.replace(found.words, ` ${TIME_MARK} `);
    }
  }
  const [first = null, second] = windows;
  const window =
    first && second && windows.length === 2 && JOINED_TIMES.test(rest)
      ? spanOf(first, second)
      : first;
  rest = rest.replace(JOINED_TIMES, " ").replaceAll(TIME_MARK, " ");
  return {
    window,
    rest: rest.replace(/\b(?:in|on|for|during|happening)\s+$/u, " "),
  };
}

/**
 * Reads time words as a date window and, for an events request, topic words
 * as /events/topic filters. "tech meetups this week" was a required term
 * "week" and the location "buffalo this week" before (12/10 protocol journey).
 */
export function parseRequest(
  request: string,
  kinds: readonly PublicMapLayer[] | undefined,
  today: string,
): ParsedRequest {
  const { window, rest } = readTime(request, today);
  return readTopics(rest, window, kinds, request);
}

/**
 * The topic half of `parseRequest`: `text` is what `readTime` left. `read`
 * narrows which topics become filters; the rest stay search words.
 */
export function readTopics(
  text: string,
  window: RequestWindow | null,
  kinds: readonly PublicMapLayer[] | undefined,
  request: string,
  read: (topic: string) => boolean = () => true,
): ParsedRequest {
  let rest = text;
  const asksForEvents =
    EVENT_NOUNS.test(rest) || EVENT_KINDS.test(rest) || MEET_WORDS.test(rest);
  EVENT_NOUNS.lastIndex = 0;
  const eventsOnly = kinds
    ? kinds.length === 1 && kinds[0] === "event"
    : !JOB_WORDS.test(rest) && (asksForEvents || window !== null);
  const topics = eventsOnly ? topicsNamedIn(rest).filter(read) : [];
  const anyTopic = topics.length > 1 && /\b(?:or|and)\b|[,/&]/u.test(rest);
  const narrow = topics.length ? (rest.match(NARROW_WORDS) ?? []) : [];
  if (topics.length) {
    for (const [pattern, topic] of EVENT_TOPIC_WORDS) {
      if (read(topic)) {
        rest = rest.replace(new RegExp(pattern.source, "gu"), " ");
      }
    }
    // "startup or maker events": the joining word is not a term to require.
    rest = rest.replace(/\b(?:or|and)\b|[,/&]/gu, " ");
  }
  if (eventsOnly) {
    rest = rest
      .replace(EVENT_NOUNS, " ")
      .replace(REGION_WORDS, " ")
      .replace(ASKING_WORDS, " ")
      .replace(/[?!.]+(?=\s|$)/gu, " ");
  }
  rest = [...narrow, rest].join(" ").replace(/\s+/gu, " ").trim();
  const query = eventsOnly ? `events ${rest}`.trim() : rest || request.trim();
  return { query, window, topics, eventsOnly, anyTopic };
}

/** Whether an event is in the window and filed under the topics asked for. */
export function eventFits(
  item: PublicMapItem,
  { window, topics, anyTopic }: Omit<ParsedRequest, "query" | "eventsOnly">,
): boolean {
  if (item.kind !== "event") {
    return true;
  }
  if (window) {
    // A series is in the window when any of its dates is, not only its next.
    const dates = item.occurrenceDates ?? (item.date ? [item.date] : []);
    if (!dates.some((date) => date >= window.from && date <= window.to)) {
      return false;
    }
  }
  const filed = (topic: string) => item.topics?.includes(topic) ?? false;
  if (!anyTopic) {
    return topics.every(filed);
  }
  // "free startup or tech events": free holds for all of them.
  const subjects = topics.filter((topic) => topic !== "free");
  return (
    (!topics.includes("free") || filed("free")) &&
    (subjects.length === 0 || subjects.some(filed))
  );
}
