// Code proposes every value an event field could take, each as an exact span
// of the block's text with the value code parsed from it. Jev only picks
// among these (pagePick.ts); it never writes a value.

import * as chrono from "chrono-node";

import type { PageBlock } from "./pageEventContracts";

import {
  canonicalIdentityKey,
  PUBLIC_IDENTITY_REGISTRY,
  type PublicIdentityRegistry,
} from "@/publicData/identity";

export const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export interface MonthlyRule {
  /** Week of the month; -1 is the last one. */
  ordinal: 1 | 2 | 3 | 4 | 5 | -1;
  weekday: Weekday;
}

/** Every candidate is `span`, exact text from the page, and a parsed value. */
export interface Candidate<T> {
  span: string;
  value: T;
}

export interface TimeRange {
  /** 24-hour local time, HH:MM. */
  start: string;
  end: string | null;
}

export interface BlockCandidates {
  titles: Candidate<string>[];
  dates: Candidate<string>[];
  times: Candidate<TimeRange>[];
  rules: Candidate<MonthlyRule>[];
  venues: Candidate<string>[];
  links: Candidate<string>[];
}

const LIMITS = {
  titles: 4,
  dates: 8,
  times: 6,
  rules: 3,
  venues: 5,
  links: 5,
} as const satisfies Record<keyof BlockCandidates, number>;

const MARKDOWN_LINK =
  /(!?)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const LIST_MARKER = /^\s*(?:[*+-]|\d+\.)\s+/;
const HEADING_MARKER = /^#{1,6}\s+/;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE = /\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/;
const STREET =
  /\b\d{1,5}\s+(?:[NSEW]\.?\s+)?[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,4}\s+(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|way|place|pl|court|ct|parkway|pkwy|highway|hwy|square|sq|plaza|terrace|ter)\b/i;
const STATE = /,\s*(?:NY|New York)\b/;
const ONLINE = /\b(?:virtual|online|zoom|webinar|livestream)\b/i;
const VENUE_LABEL =
  /^[\s*+_-]*(?:location|where|venue|place)[*_\s]*:[*_\s]*(\S.*?)\s*$/i;
const MAP_HOSTS =
  /^(?:maps\.google\.[a-z.]+|www\.google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl|maps\.apple\.com)$/;
const ORDINALS = new Map<string, MonthlyRule["ordinal"]>([
  ["first", 1],
  ["1st", 1],
  ["second", 2],
  ["2nd", 2],
  ["third", 3],
  ["3rd", 3],
  ["fourth", 4],
  ["4th", 4],
  ["fifth", 5],
  ["5th", 5],
  ["last", -1],
]);
const MONTHLY_RULE = new RegExp(
  `\\b(${[...ORDINALS.keys()].join("|")})\\s+(${WEEKDAYS.join("|")})s?\\s+(?:of\\s+)?(?:each|every|the)\\s+month\\b`,
  "gi",
);

export function plainText(markdown: string): string {
  return markdown
    .replace(MARKDOWN_LINK, (_match, image: string, label: string) =>
      image ? "" : label,
    )
    .replace(/\\([\\`*_{}[\]()#+.!-])/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(HEADING_MARKER, "")
    .replace(LIST_MARKER, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Link targets blanked out, same length, so parsers only see visible text. */
function visibleText(text: string): string {
  return text.replace(MARKDOWN_LINK, (match) => {
    const target = match.indexOf("](");
    return match.slice(0, target + 1) + " ".repeat(match.length - target - 1);
  });
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function clock(component: chrono.ParsedComponents): string {
  return `${twoDigits(component.get("hour") ?? 0)}:${twoDigits(component.get("minute") ?? 0)}`;
}

type Meridiem = "am" | "pm";

/** How often the page states each clock time ("7:30") as AM and as PM. */
export interface MeridiemCounts {
  readonly byClock: ReadonlyMap<string, { am: number; pm: number }>;
  readonly total: { am: number; pm: number };
}

const STATED_MERIDIEM =
  /\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?\s?m\b\.?/giu;

export function meridiemCounts(text: string): MeridiemCounts {
  const byClock = new Map<string, { am: number; pm: number }>();
  const total = { am: 0, pm: 0 };
  for (const match of visibleText(text).matchAll(STATED_MERIDIEM)) {
    const key = `${Number(match[1])}:${match[2] ?? "00"}`;
    const meridiem: Meridiem = match[3]!.toLowerCase() === "a" ? "am" : "pm";
    const counts = byClock.get(key) ?? { am: 0, pm: 0 };
    counts[meridiem] += 1;
    byClock.set(key, counts);
    total[meridiem] += 1;
  }
  return { byClock, total };
}

function majority(counts: { am: number; pm: number }): Meridiem | null {
  return counts.am === counts.pm ? null : counts.am > counts.pm ? "am" : "pm";
}

/**
 * A clock time with its AM or PM settled by what the page says most. A page
 * that lists a show at "7:30 PM" nine times and "7:30 AM" once means PM; a
 * bare "7:30" takes the meridiem the page uses for that time, else the one
 * it uses most. A tie, or a bare time on a page that states no meridiem at
 * all, is ambiguous and yields null: no time beats a wrong one.
 */
function settledClock(
  component: chrono.ParsedComponents,
  counts: MeridiemCounts,
): string | null {
  const hour = component.get("hour") ?? 0;
  const minute = component.get("minute") ?? 0;
  const stated = component.isCertain("meridiem");
  // 24-hour times ("18:00", "0:30") are unambiguous.
  if (!stated && (hour === 0 || hour > 12)) {
    return clock(component);
  }
  const twelve = hour % 12 || 12;
  const own = counts.byClock.get(`${twelve}:${twoDigits(minute)}`);
  const said: Meridiem = hour >= 12 ? "pm" : "am";
  const meridiem = stated
    ? own && own.am > 0 && own.pm > 0
      ? majority(own)
      : said
    : own
      ? majority(own)
      : twelve === 12
        ? said
        : majority(counts.total);
  if (meridiem === null) {
    return null;
  }
  const settled = (twelve % 12) + (meridiem === "pm" ? 12 : 0);
  return `${twoDigits(settled)}:${twoDigits(minute)}`;
}

function dayOf(component: chrono.ParsedComponents): string {
  return `${component.get("year")}-${twoDigits(component.get("month") ?? 1)}-${twoDigits(component.get("day") ?? 1)}`;
}

/** One candidate per value, keeping its longest span as the evidence. */
function unique<T>(candidates: Candidate<T>[], limit: number): Candidate<T>[] {
  const byValue = new Map<string, Candidate<T>>();
  for (const candidate of candidates) {
    const key = JSON.stringify(candidate.value);
    const existing = byValue.get(key);
    if (
      candidate.span.length > 0 &&
      (!existing || candidate.span.length > existing.span.length)
    ) {
      byValue.set(key, candidate);
    }
  }
  return [...byValue.values()].slice(0, limit);
}

/** A line that only states a date or time ("Saturday, October 3"). */
export function isDateOrTimeLine(line: string, reference: Date): boolean {
  const trimmed = plainText(line);
  if (trimmed.length === 0 || trimmed.length > 60) {
    return false;
  }
  const covered = chrono.strict
    .parse(trimmed, reference)
    .reduce((total, result) => total + result.text.trim().length, 0);
  return covered >= trimmed.length * 0.8;
}

function dateAndTimeCandidates(
  text: string,
  reference: Date,
  counts: MeridiemCounts,
): Pick<BlockCandidates, "dates" | "times"> {
  const visible = visibleText(text);
  const results = chrono.strict.parse(visible, reference);
  const spanOf = (from: number, to: number) => text.slice(from, to).trim();
  const dates: Candidate<string>[] = [];
  const times: Candidate<TimeRange>[] = [];
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index]!;
    const from = result.index;
    let to = result.index + result.text.length;
    if (result.start.isCertain("day")) {
      dates.push({ span: spanOf(from, to), value: dayOf(result.start) });
    }
    if (!result.start.isCertain("hour")) {
      continue;
    }
    const start = settledClock(result.start, counts);
    let end = result.end?.isCertain("hour")
      ? settledClock(result.end, counts)
      : null;
    // "10:00 AM 12:00 PM": two bare times on one line are one range.
    const next = results[index + 1];
    if (
      end === null &&
      next &&
      !next.start.isCertain("day") &&
      next.start.isCertain("hour") &&
      /^[\s–—-]*(?:to\s*)?$/i.test(visible.slice(to, next.index))
    ) {
      end = settledClock(next.start, counts);
      to = next.index + next.text.length;
      index += 1;
    }
    if (start === null) {
      continue;
    }
    times.push({
      span: spanOf(from, to),
      value: { start, end },
    });
  }
  return { dates, times };
}

function ruleCandidates(text: string): Candidate<MonthlyRule>[] {
  return [...visibleText(text).matchAll(MONTHLY_RULE)].flatMap((match) => {
    const ordinal = ORDINALS.get(match[1]!.toLowerCase());
    const weekday = WEEKDAYS.find((day) => day === match[2]!.toLowerCase());
    return ordinal && weekday
      ? [
          {
            span: text.slice(match.index, match.index + match[0].length),
            value: { ordinal, weekday },
          },
        ]
      : [];
  });
}

function titleCandidates(
  block: PageBlock,
  lines: string[],
  reference: Date,
): Candidate<string>[] {
  const titles: Candidate<string>[] = [];
  const add = (span: string) => {
    const trimmed = span.trim();
    const value = plainText(trimmed);
    if (
      value.length >= 3 &&
      value.length <= 140 &&
      /[a-z]/i.test(value) &&
      !isDateOrTimeLine(value, reference)
    ) {
      titles.push({ span: trimmed, value });
    }
  };
  if (block.heading) {
    const link = /^\[([^\]]+)\]\(/.exec(block.heading.replace(/^\*+/, ""));
    add(link ? link[1]! : block.heading);
  }
  const content = lines.filter((line) => !HEADING_MARKER.test(line));
  const bold = /\*\*([^*]+)\*\*/.exec(content.join("\n"));
  if (bold) {
    add(bold[1]!.replace(/:$/, ""));
  }
  const first = content.find((line) => plainText(line).length > 0);
  if (first) {
    const withoutMarker = first.replace(LIST_MARKER, "");
    const link = /^\*{0,2}\[([^\]]+)\]\(/.exec(withoutMarker);
    add(link ? link[1]! : withoutMarker);
  }
  return titles;
}

function isVenueLine(line: string, reference: Date): boolean {
  const plain = plainText(line);
  return (
    plain.length > 0 &&
    plain.length <= 100 &&
    !HEADING_MARKER.test(line) &&
    !EMAIL.test(line) &&
    !PHONE.test(line) &&
    chrono.strict.parse(plain, reference).length === 0
  );
}

/** Strips a leading "At " or "@ " and trailing Markdown from a venue span. */
function venueSpan(span: string): string {
  return span
    .replace(LIST_MARKER, "")
    .replace(/^(?:at|@)\s+/i, "")
    .replace(/[\s*_]+$/, "")
    .trim();
}

function venueCandidates(
  text: string,
  lines: string[],
  reference: Date,
  registry: PublicIdentityRegistry,
): Candidate<string>[] {
  const venues: Candidate<string>[] = [];
  const add = (span: string) => {
    const cleaned = venueSpan(span);
    const value = cleaned
      .split("\n")
      .map((line) => plainText(line).replace(/,$/, ""))
      .filter(Boolean)
      .join(", ");
    if (value.length >= 3) {
      venues.push({ span: cleaned, value });
    }
  };
  lines.forEach((line, index) => {
    const labelled = VENUE_LABEL.exec(line);
    if (labelled) {
      add(labelled[1]!);
      return;
    }
    const visible = visibleText(line);
    const mapLink = [...line.matchAll(MARKDOWN_LINK)].find((match) => {
      try {
        return MAP_HOSTS.test(new URL(match[3]!).hostname);
      } catch {
        return false;
      }
    });
    if (mapLink) {
      add(line.slice(0, mapLink.index));
      return;
    }
    if (
      (STREET.test(visible) || STATE.test(visible)) &&
      !HEADING_MARKER.test(line) &&
      !EMAIL.test(line)
    ) {
      // The address with the venue-name and city lines around it.
      let first = index;
      let last = index;
      while (
        first > 0 &&
        index - first < 2 &&
        lines[first - 1]!.trim() !== "" &&
        !LIST_MARKER.test(lines[first - 1]!) &&
        isVenueLine(lines[first - 1]!, reference)
      ) {
        first -= 1;
      }
      while (
        last < lines.length - 1 &&
        last - first < 3 &&
        lines[last + 1]!.trim() !== "" &&
        !LIST_MARKER.test(lines[last + 1]!) &&
        isVenueLine(lines[last + 1]!, reference)
      ) {
        last += 1;
      }
      add(lines.slice(first, last + 1).join("\n"));
      return;
    }
    const plain = plainText(line);
    if (
      ONLINE.test(plain) &&
      plain.length <= 60 &&
      !HEADING_MARKER.test(line) &&
      isVenueLine(line, reference)
    ) {
      add(line);
    }
  });
  const lower = text.toLowerCase();
  for (const place of new Set(registry.places.values())) {
    for (const name of [place.label, ...(place.aliases ?? [])]) {
      const at = lower.indexOf(name.toLowerCase());
      if (at >= 0 && canonicalIdentityKey(name).length > 0) {
        add(text.slice(at, at + name.length));
      }
    }
  }
  return venues;
}

const NOT_EVENT_LINK =
  /^(?:mailto|tel|sms|javascript):|google\.com\/calendar|[?&]format=ical|\.(?:ics|vcs)(?:$|[?#])|\/(?:vcal|ical)\//i;

function linkCandidates(
  text: string,
  pageUrl: string,
  allowedHosts: readonly string[],
): Candidate<string>[] {
  const links: Candidate<string>[] = [];
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const [, image, , target] = match;
    if (image || !target || NOT_EVENT_LINK.test(target)) {
      continue;
    }
    try {
      const url = new URL(target, pageUrl);
      url.hash = "";
      if (
        url.toString() !== pageUrl &&
        url.protocol === "https:" &&
        allowedHosts.includes(url.hostname) &&
        !MAP_HOSTS.test(url.hostname)
      ) {
        links.push({ span: target, value: url.toString() });
      }
    } catch {
      // Not a URL; not a candidate.
    }
  }
  return links;
}

export function blockCandidates(
  block: PageBlock,
  context: {
    reference: Date;
    pageUrl: string;
    allowedHosts: readonly string[];
    registry?: PublicIdentityRegistry;
    /**
     * The whole page's AM/PM usage, so one block's typo is outvoted by the
     * rest of the page. Defaults to the block's own text.
     */
    meridiems?: MeridiemCounts;
  },
): BlockCandidates {
  const lines = block.text.split("\n");
  const { dates, times } = dateAndTimeCandidates(
    block.text,
    context.reference,
    context.meridiems ?? meridiemCounts(block.text),
  );
  return {
    titles: unique(
      titleCandidates(block, lines, context.reference),
      LIMITS.titles,
    ),
    dates: unique(dates, LIMITS.dates),
    times: unique(times, LIMITS.times),
    rules: unique(ruleCandidates(block.text), LIMITS.rules),
    venues: unique(
      venueCandidates(
        block.text,
        lines,
        context.reference,
        context.registry ?? PUBLIC_IDENTITY_REGISTRY,
      ),
      LIMITS.venues,
    ),
    links: unique(
      linkCandidates(block.text, context.pageUrl, context.allowedHosts),
      LIMITS.links,
    ),
  };
}
