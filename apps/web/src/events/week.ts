import { parseLocalEventTiming, statesEndTime } from "./eventTiming";
import { eventPath } from "./publicIndex";
import type { PublishedEvent } from "./schema";
import {
  eventOrganizerUrl,
  hostName,
  organizationPath,
  topicLink,
  type HostSlugLookup,
} from "./topicPages";
import { eventTimeLabel, eventTopicsFor, nextSevenDays } from "./topics";
import { eventVenueLabel } from "./venues";

import { addDays, formatBuffaloDate } from "@/time/buffaloDate";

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

/** What the week shows of a topic; its longer heading stays on the server. */
export interface WeekTopic {
  readonly slug: string;
  readonly label: string;
  readonly path: string;
}

/**
 * One night out, as the browser gets it: only what the week draws. Every
 * card crosses the wire, so a field nothing reads costs each visitor bytes.
 */
export interface WeekCard {
  readonly key: string;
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
  readonly host: string;
  readonly hostKey: string;
  readonly hostPath: string | null;
  readonly admission: "free" | "paid" | null;
  readonly organizerUrl: string | null;
  readonly source: string | null;
  readonly checkedAt: string;
  readonly imagePath: string | null;
  /** Topic slugs; their names and pages are in the week's `topics`, once. */
  readonly topics: readonly string[];
  readonly forBuilders: boolean;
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
  /** Every topic a card names, by slug. */
  readonly topics: Readonly<Record<string, WeekTopic>>;
  readonly count: number;
  readonly hosts: number;
}

function cardOf(
  event: PublishedEvent,
  date: string,
  hostSlug: HostSlugLookup,
  topicIndex: Map<string, WeekTopic>,
): WeekCard {
  const timing = parseLocalEventTiming(event.dateOrCadence, date);
  const timeLabel = eventTimeLabel(event.dateOrCadence, date);
  const timed = timing !== null && timing.startDate === date && timeLabel;
  const slug = hostSlug(event.organization.id);
  const topics = eventTopicsFor(event).map((topic) => {
    if (!topicIndex.has(topic.slug)) {
      const { slug, label, path } = topicLink(topic);
      topicIndex.set(slug, { slug, label, path });
    }
    return topic.slug;
  });
  return {
    key: `${event.id}@${date}`,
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
    host: event.host,
    hostKey: event.organization.id,
    hostPath: slug ? organizationPath(slug) : null,
    admission: event.admission ?? null,
    organizerUrl: eventOrganizerUrl(event),
    source: hostName(event.source.canonicalUrl),
    checkedAt: event.checkedAt,
    imagePath: event.imagePath,
    topics,
    forBuilders: topics.some((slug) => BUILDER_TOPICS.has(slug)),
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

/**
 * Free by the same rule as the Free events page (the `free` topic): the
 * organizer's source says so, or the title does. The Free chip, the Free tag
 * and the topic page agree because they all read this.
 */
export function isFreeCard(card: Pick<WeekCard, "topics">): boolean {
  return card.topics.includes("free");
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
  const topicIndex = new Map<string, WeekTopic>();

  for (const event of events) {
    // A continuous run that covers the whole week is context, not a night out.
    if (
      event.rangeEndDate &&
      event.rangeEndDate >= end &&
      (event.occurrenceDates[0] ?? today) <= today
    ) {
      running.push(cardOf(event, today, hostSlug, topicIndex));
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
      perDay.get(date)?.push(cardOf(event, date, hostSlug, topicIndex));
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
      }),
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
    topics: Object.fromEntries(topicIndex),
    count: all.length,
    hosts: new Set(all.map((card) => card.hostKey)).size,
  };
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
