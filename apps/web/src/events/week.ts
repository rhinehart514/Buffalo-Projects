import { parseLocalEventTiming, statesEndTime } from "./eventTiming";
import { eventPath } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  eventOrganizerUrl,
  hostName,
  organizationPath,
  topicLink,
  type HostSlugLookup,
  type TopicLink,
} from "./topicPages";
import { eventTimeLabel, eventTopicsFor, nextSevenDays } from "./topics";
import { eventVenueLabel } from "./venues";

import {
  addDays,
  formatBuffaloDate,
  localWallMinutes,
  todayIso,
} from "@/time/buffaloDate";

/**
 * The week as a canvas (picked 2026-12-09): seven days side by side, every
 * occurrence placed at its hour, a host's busy day folded into one stack.
 * This module only shapes published facts; nothing here is estimated.
 */

/** Topics a Buffalo builder looks for first; the "For builders" filter. */
const BUILDER_TOPICS = new Set([
  "tech",
  "startups",
  "networking",
  "meetups",
  "maker",
]);

/** A host with this many cards on one day folds them into one stack. */
export const WEEK_FOLD_AT = 4;

export interface WeekCard {
  readonly key: string;
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly date: string;
  /** Minutes after midnight, Buffalo time; null when the host gave no time. */
  readonly start: number | null;
  /** Only when the host published an end; never assumed. */
  readonly end: number | null;
  readonly timeLabel: string | null;
  /** The host's own words for when it happens, shown as published. */
  readonly schedule: string;
  readonly venue: string | null;
  readonly online: boolean;
  readonly host: string;
  readonly hostKey: string;
  readonly hostPath: string | null;
  readonly admission: "free" | "paid" | null;
  readonly organizerUrl: string | null;
  readonly source: string | null;
  readonly checkedAt: string;
  readonly imagePath: string | null;
  readonly imageAlt: string | null;
  readonly topics: readonly TopicLink[];
  readonly forBuilders: boolean;
  /** Hosted here with a lineup: people take a spot on our page. */
  readonly native: boolean;
}

export interface WeekStack {
  readonly key: string;
  readonly host: string;
  readonly hostKey: string;
  readonly hostPath: string | null;
  readonly start: number | null;
  readonly cards: readonly WeekCard[];
}

export type WeekItem =
  | { readonly kind: "card"; readonly card: WeekCard }
  | { readonly kind: "stack"; readonly stack: WeekStack };

export interface WeekDay {
  readonly date: string;
  /** "WED" */
  readonly weekday: string;
  /** "9" */
  readonly day: string;
  /** "Wednesday, December 9" */
  readonly label: string;
  readonly count: number;
  /**
   * The day's top row: cards with no published time, then each busy host's
   * stack, since a host running many things spans the day, not one hour.
   */
  readonly allDay: readonly WeekItem[];
  /** Timed items keyed by hour (0 to 23), each ordered by start. */
  readonly hours: Readonly<Record<number, readonly WeekItem[]>>;
}

export interface EventWeek {
  readonly today: string;
  readonly start: string;
  readonly end: string;
  readonly days: readonly WeekDay[];
  /** First and last hour that hold a timed card, for the shared axis. */
  readonly firstHour: number;
  readonly lastHour: number;
  /** Continuous runs (an exhibit, a market) that span the week. */
  readonly running: readonly WeekCard[];
  readonly count: number;
  readonly hosts: number;
}

function online(event: PublishedEvent): boolean {
  return /\b(?:online|virtual|zoom)\b/iu.test(event.venue);
}

function cardOf(
  event: PublishedEvent,
  date: string,
  hostSlug: HostSlugLookup,
): WeekCard {
  const timing = parseLocalEventTiming(event.dateOrCadence, date);
  const timeLabel = eventTimeLabel(event.dateOrCadence, date);
  const timed = timing !== null && timing.startDate === date && timeLabel;
  const slug = hostSlug(event.organization.id);
  const topics = eventTopicsFor(event).map(topicLink);
  return {
    key: `${event.id}@${date}`,
    id: event.id,
    name: event.name,
    path: eventPath(event),
    date,
    start: timed ? timing.startMinutes : null,
    end:
      timed &&
      timing.endMinutes !== null &&
      timing.endDate === date &&
      statesEndTime(event.dateOrCadence)
        ? timing.endMinutes
        : null,
    timeLabel: timed ? timeLabel : null,
    schedule: event.dateOrCadence,
    venue: eventVenueLabel(event.venue, event.name),
    online: online(event),
    host: event.host,
    hostKey: event.organization.id,
    hostPath: slug ? organizationPath(slug) : null,
    admission: event.admission ?? null,
    organizerUrl: eventOrganizerUrl(event),
    source: hostName(event.source.canonicalUrl),
    checkedAt: event.checkedAt,
    imagePath: event.imagePath,
    imageAlt: event.imageAlt,
    topics,
    forBuilders: topics.some((topic) => BUILDER_TOPICS.has(topic.slug)),
    native: Boolean(event.organizationRecord?.lineup),
  };
}

function byStart(a: WeekCard, b: WeekCard): number {
  return (
    (a.start ?? -1) - (b.start ?? -1) ||
    a.name.localeCompare(b.name) ||
    a.key.localeCompare(b.key)
  );
}

/** A host's busy day becomes one stack; everyone else stays a card. */
function fold(cards: readonly WeekCard[]): WeekItem[] {
  const byHost = new Map<string, WeekCard[]>();
  for (const card of cards) {
    byHost.set(card.hostKey, [...(byHost.get(card.hostKey) ?? []), card]);
  }
  const items: WeekItem[] = [];
  for (const group of byHost.values()) {
    if (group.length >= WEEK_FOLD_AT) {
      const sorted = [...group].sort(byStart);
      const first = sorted[0]!;
      items.push({
        kind: "stack",
        stack: {
          key: `${first.hostKey}@${first.date}`,
          host: first.host,
          hostKey: first.hostKey,
          hostPath: first.hostPath,
          start: sorted.find((card) => card.start !== null)?.start ?? null,
          cards: sorted,
        },
      });
    } else {
      items.push(...group.map((card) => ({ kind: "card" as const, card })));
    }
  }
  return items.sort((a, b) => itemStart(a) - itemStart(b));
}

export function itemStart(item: WeekItem): number {
  return (item.kind === "card" ? item.card.start : item.stack.start) ?? -1;
}

export function itemCards(item: WeekItem): readonly WeekCard[] {
  return item.kind === "card" ? [item.card] : item.stack.cards;
}

/** Seven days from today, every occurrence placed on its day and hour. */
export function buildEventWeek(
  events: readonly PublishedEvent[],
  today: string,
  hostSlug: HostSlugLookup,
): EventWeek {
  const { start, end } = nextSevenDays(today);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(today, index));
  const perDay = new Map<string, WeekCard[]>(dates.map((date) => [date, []]));
  const running: WeekCard[] = [];

  for (const event of events) {
    // A continuous run that covers the whole week is context, not a night out.
    if (
      event.rangeEndDate &&
      event.rangeEndDate >= end &&
      (event.occurrenceDates[0] ?? today) <= today
    ) {
      running.push(cardOf(event, today, hostSlug));
      continue;
    }
    const inWeek = event.occurrenceDates.filter(
      (date) => date >= start && date <= end,
    );
    // A run under way since before today is listed today, once.
    const listed =
      inWeek.length > 0
        ? inWeek
        : event.rangeEndDate &&
            event.rangeEndDate >= today &&
            (event.occurrenceDates[0] ?? end) < today
          ? [today]
          : [];
    for (const date of listed) {
      perDay.get(date)?.push(cardOf(event, date, hostSlug));
    }
  }

  let firstHour = 24;
  let lastHour = -1;
  const days = dates.map((date): WeekDay => {
    const cards = (perDay.get(date) ?? []).sort(byStart);
    const items = fold(cards);
    const hours: Record<number, WeekItem[]> = {};
    const allDay: WeekItem[] = [];
    for (const item of items) {
      const minutes = itemStart(item);
      if (minutes < 0 || item.kind === "stack") {
        allDay.push(item);
        continue;
      }
      const hour = Math.floor(minutes / 60);
      (hours[hour] ??= []).push(item);
      firstHour = Math.min(firstHour, hour);
      lastHour = Math.max(lastHour, hour);
    }
    return {
      date,
      weekday: formatBuffaloDate(date, {
        weekday: "short",
        month: undefined,
        day: undefined,
        year: undefined,
      }).toUpperCase(),
      day: String(Number(date.slice(8, 10))),
      label: formatBuffaloDate(date, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: undefined,
      }),
      count: cards.length,
      allDay: allDay.sort(
        (a, b) =>
          Number(a.kind === "stack") - Number(b.kind === "stack") ||
          itemStart(a) - itemStart(b),
      ),
      hours,
    };
  });

  const all = days.flatMap((day) =>
    [...day.allDay, ...Object.values(day.hours).flat()].flatMap(itemCards),
  );
  return {
    today,
    start,
    end,
    days,
    firstHour: firstHour > lastHour ? 9 : firstHour,
    lastHour: firstHour > lastHour ? 21 : lastHour,
    running: running.sort(byStart),
    count: all.length,
    hosts: new Set(all.map((card) => card.hostKey)).size,
  };
}

/** Today in Buffalo and minutes past midnight there, read from a clock. */
export interface BuffaloClock {
  readonly date: string;
  readonly minutes: number;
}

export function readBuffaloClock(now = new Date()): BuffaloClock {
  return { date: todayIso(now), minutes: localWallMinutes(now) };
}

/** When one occurrence runs, as its host published it. */
export interface PublishedSpan {
  readonly startDate: string;
  readonly endDate: string;
  readonly startMinutes: number | null;
  /** Only a published end; with none, nobody knows when it stops. */
  readonly endMinutes: number | null;
}

/**
 * Under way by the reader's clock: started, and its published end not yet
 * reached. Without a published start and end it is never called under way.
 */
export function isHappeningNow(
  span: PublishedSpan | null,
  now: BuffaloClock | null,
): boolean {
  if (!span || !now || span.startMinutes === null || span.endMinutes === null) {
    return false;
  }
  const at = (date: string, minutes: number) =>
    `${date}T${String(minutes).padStart(4, "0")}`;
  const clock = at(now.date, now.minutes);
  return (
    at(span.startDate, span.startMinutes) <= clock &&
    clock < at(span.endDate, span.endMinutes)
  );
}

/**
 * The day the reader is on, from their clock rather than the build's. A
 * cached page built yesterday still marks the right day; when the clock falls
 * outside the week, the week's own first day stands.
 */
export function weekToday(week: EventWeek, now: BuffaloClock | null): string {
  return now && week.days.some((day) => day.date === now.date)
    ? now.date
    : week.today;
}

/** The parts of the week a link can open on: `/events?when=today|weekend`. */
export const WEEK_WHEN = ["today", "weekend"] as const;
export type WeekWhen = (typeof WEEK_WHEN)[number];

/** Friday, Saturday and Sunday by their UTC weekday (0 is Sunday). */
const WEEKEND_DAYS = new Set([5, 6, 0]);

function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

/**
 * The dates of the week a `when` shows: today alone, or the first run of
 * Friday to Sunday from today (the weekend under way, else the coming one).
 * With no `when`, all seven days.
 */
export function weekDatesFor(
  week: EventWeek,
  when: WeekWhen | null,
  today: string,
): readonly string[] {
  const dates = week.days.map((day) => day.date);
  if (when === "today") {
    return dates.includes(today) ? [today] : dates.slice(0, 1);
  }
  if (when === "weekend") {
    const from = dates.filter((date) => date >= today);
    const first = from.findIndex((date) => WEEKEND_DAYS.has(weekdayOf(date)));
    if (first < 0) {
      return dates;
    }
    const rest = from.slice(first);
    const end = rest.findIndex((date) => !WEEKEND_DAYS.has(weekdayOf(date)));
    return end < 0 ? rest : rest.slice(0, end);
  }
  return dates;
}

/**
 * Over by the reader's clock: every card on an earlier day, and on today a
 * card whose published end (or, with no end, its start) has passed. A card
 * still under way is never past. Untimed cards stay lit until the day ends.
 */
export function cardIsPast(card: WeekCard, now: BuffaloClock | null): boolean {
  if (now === null) {
    return false;
  }
  if (card.date !== now.date) {
    return card.date < now.date;
  }
  if (card.start === null) {
    return false;
  }
  return (card.end ?? card.start) < now.minutes;
}
