import { shortDate } from "./pageText";
import { type BuffaloClock, isHappeningNow } from "./useBuffaloClock";
import type { EventWeek, WeekCard, WeekDay, WeekItem, WeekStack } from "./week";
import {
  isFreeCard,
  itemCards,
  itemStart,
  WEEK_FOLD_AT,
  type WeekWhen,
  weekDatesFor,
} from "./weekView";
import { runDays, sentence, startsIn } from "./weekWords";

import { matchesWords } from "@/lib/wordMatch";

/**
 * What the week shows for a filter, a search and a clock. The week page only
 * draws it. This runs in the browser, so it takes the week's types and never
 * its builder, which holds the published events.
 */

export const WEEK_ONLY = ["builders", "free"] as const;
export type WeekOnly = (typeof WEEK_ONLY)[number];

/** What the reader asked to see. */
export interface WeekAsk {
  readonly only: WeekOnly | null;
  /** A search as typed; null when there is none. */
  readonly query: string | null;
  readonly when: WeekWhen | null;
  /** A week still to come: it has no today and no weekend chip. */
  readonly later: boolean;
}

/** The search in `?q=`, or null when it holds no letter or number. */
export function searchText(query: string | null): string | null {
  return query && /[\p{L}\p{N}]/u.test(query) ? query.trim() : null;
}

function matches(card: WeekCard, { only, query }: WeekAsk): boolean {
  if (only === "builders" && !card.forBuilders) {
    return false;
  }
  if (only === "free" && !isFreeCard(card)) {
    return false;
  }
  return (
    query === null ||
    matchesWords([card.name, card.host, card.venue, ...card.topics], query)
  );
}

/**
 * The item with only the cards that pass. A pile left with fewer cards than
 * make a busy day is cards again, each at its own hour.
 */
function narrow(item: WeekItem, keep: (card: WeekCard) => boolean): WeekItem[] {
  if (item.kind === "card") {
    return keep(item.card) ? [item] : [];
  }
  const cards = item.stack.cards.filter(keep);
  if (cards.length >= WEEK_FOLD_AT) {
    return [{ kind: "stack", stack: { ...item.stack, cards } }];
  }
  return cards.map((card) => ({ kind: "card", card }));
}

function dayItems(day: WeekDay): readonly WeekItem[] {
  return [...day.allDay, ...Object.values(day.hours).flat()];
}

/** One untimed event as a reader tells it apart: its name and its host. */
function sameEvent(card: WeekCard): string {
  return `${card.name}|${card.hostKey}`;
}

/** An untimed event listed on several of the days shown, said once. */
export interface WeekRun {
  readonly card: WeekCard;
  readonly dates: readonly string[];
}

/**
 * Untimed events that come back on two or more of the days shown (a
 * library's puzzle table, a holiday market), each once, in the order first
 * seen. Listed day by day they filled every day's top row with the same names.
 */
export function repeatedRuns(
  days: readonly WeekDay[],
  keep: (card: WeekCard) => boolean,
): WeekRun[] {
  const seen = new Map<string, { card: WeekCard; dates: string[] }>();
  for (const day of days) {
    for (const card of day.allDay.flatMap(itemCards)) {
      if (card.start !== null || !keep(card)) {
        continue;
      }
      const run = seen.get(sameEvent(card));
      if (!run) {
        seen.set(sameEvent(card), { card, dates: [day.date] });
      } else if (!run.dates.includes(day.date)) {
        run.dates.push(day.date);
      }
    }
  }
  return [...seen.values()].filter((run) => run.dates.length > 1);
}

export interface ShownDay {
  readonly day: WeekDay;
  readonly allDay: readonly WeekItem[];
  /** Timed items by hour (0 to 23), earliest hour first. */
  readonly hours: ReadonlyMap<number, readonly WeekItem[]>;
  /** A host's busy day, folded into the day's one "+N more" line. */
  readonly piles: readonly WeekStack[];
  /** Every event that matches on this day, one listed as a run included. */
  readonly count: number;
}

/**
 * The day as shown. Unfiltered, every host pile leaves the hours and folds
 * into one line at the top of the day, so the one-off events are what the
 * week shows first (picked 2026-12-10). A filter or a search keeps piles in
 * place, so what matched is never folded away.
 */
export function showDay(
  day: WeekDay,
  keep: (card: WeekCard) => boolean,
  {
    fold = false,
    listedAsRun = () => false,
  }: {
    fold?: boolean;
    listedAsRun?: (card: WeekCard) => boolean;
  } = {},
): ShownDay {
  const piles: WeekStack[] = [];
  const allDay: WeekItem[] = [];
  const byHour = new Map<number, WeekItem[]>();
  const items = dayItems(day);
  // Placed after narrowing: a card that left a pile goes back to its hour.
  for (const item of items.flatMap((each) =>
    narrow(each, (card) => keep(card) && !listedAsRun(card)),
  )) {
    if (item.kind === "stack" && fold) {
      piles.push(item.stack);
    } else if (item.kind === "stack" || item.card.start === null) {
      allDay.push(item);
    } else {
      const hour = Math.floor(item.card.start / 60);
      byHour.set(hour, [...(byHour.get(hour) ?? []), item]);
    }
  }
  return {
    day,
    allDay,
    hours: new Map(
      [...byHour.entries()]
        .sort(([a], [b]) => a - b)
        .map(([hour, kept]) => [
          hour,
          kept.sort((a, b) => itemStart(a) - itemStart(b)),
        ]),
    ),
    piles,
    count: items.flatMap(itemCards).filter(keep).length,
  };
}

/**
 * The phone's day: the one asked for, else the first day with something that
 * matches (today first), so a filter never opens on an empty day when a later
 * one has matches; else today, else the first day shown.
 */
export function openingDay<
  T extends { readonly day: { readonly date: string }; readonly count: number },
>(shown: readonly T[], dayParam: string | null, today: string): T {
  return (
    shown.find((day) => day.day.date === dayParam) ??
    shown.find((day) => day.day.date === today && day.count > 0) ??
    shown.find((day) => day.day.date >= today && day.count > 0) ??
    shown.find((day) => day.day.date === today) ??
    shown[0]!
  );
}

export interface WeekFigure {
  /** The days it counts: null for the whole week. */
  readonly span: WeekWhen | null;
  readonly label: string;
  readonly value: number;
}

/** How many match in each span of days a reader can narrow to. */
function figuresFor(
  week: EventWeek,
  counts: ReadonlyMap<string, number>,
  { later }: WeekAsk,
  today: string,
  weekOf: string,
): WeekFigure[] {
  const figure = (span: WeekWhen | null, label: string) => {
    const dates = weekDatesFor(week, span, today);
    const value = dates.reduce((sum, date) => sum + (counts.get(date) ?? 0), 0);
    return { span, label, value, days: dates.length };
  };
  const whole = figure(null, later ? sentence(weekOf) : "This week");
  const weekend = figure("weekend", "This weekend");
  const figures = later
    ? [whole]
    : [
        whole,
        figure("today", "Today"),
        // A week with no weekend left in it shows no weekend figure.
        ...(weekend.days < whole.days ? [weekend] : []),
      ];
  return figures.map(({ span, label, value }) => ({ span, label, value }));
}

/** An event on several days, with the days it is on: "Mon–Fri", "All week". */
export interface WeekSpanningCard {
  readonly card: WeekCard;
  readonly when: string;
}

export interface ShownWeek {
  readonly days: readonly ShownDay[];
  /** What runs all week, then what comes back on several days. */
  readonly spanning: readonly WeekSpanningCard[];
  /** How many match on the days shown, and how many are listed there. */
  readonly total: number;
  readonly listed: number;
  readonly empty: boolean;
  readonly filtered: boolean;
  readonly figures: readonly WeekFigure[];
  /** "Wed 9–Tue 15", or "Wed 9" for one day. */
  readonly span: string;
  /** "today", "this weekend", "in the week of Jan 4". */
  readonly period: string;
  /** "week of Jan 4" */
  readonly weekOf: string;
  /** The same runs as one day's list shows them. */
  readonly spanningOn: (date: string) => readonly WeekSpanningCard[];
}

/** The week through what the reader asked for. `today` is "" for a later week. */
export function showWeek(
  week: EventWeek,
  ask: WeekAsk,
  today: string,
): ShownWeek {
  const { only, query, when, later } = ask;
  const running = week.running.filter((card) => matches(card, ask));
  const matching = new Set(
    week.days
      .flatMap(dayItems)
      .flatMap(itemCards)
      .filter((card) => matches(card, ask)),
  );
  const keep = (card: WeekCard) => matching.has(card);
  const dates = new Set(weekDatesFor(week, when, today));
  const days = week.days.filter((day) => dates.has(day.date));
  // An untimed event on several days is listed once, above the days; each
  // day still counts it.
  const runs = repeatedRuns(days, keep);
  const repeated = new Set(runs.map((run) => sameEvent(run.card)));
  const filtered = only !== null || query !== null;
  const shown = days.map((day) =>
    showDay(day, keep, {
      fold: !filtered,
      listedAsRun: (card) =>
        card.start === null && repeated.has(sameEvent(card)),
    }),
  );
  const counts = new Map(
    week.days.map((day) => [
      day.date,
      dayItems(day).flatMap(itemCards).filter(keep).length,
    ]),
  );
  const total = shown.reduce((sum, day) => sum + day.count, 0);
  const weekOf = `week of ${shortDate(week.start)}`;
  const first = days[0];
  const last = days.at(-1);
  const allWeek = running.map((card) => ({ card, when: "All week" }));
  const onDays = runs.map((run) => ({
    card: run.card,
    when: runDays(run.dates, week.days),
    dates: run.dates,
  }));
  return {
    days: shown,
    spanning: [...allWeek, ...onDays],
    total,
    listed: days.reduce((sum, day) => sum + day.count, 0),
    empty: total === 0 && running.length === 0,
    filtered,
    figures: figuresFor(week, counts, ask, today, weekOf),
    span:
      first && last && first.date !== last.date
        ? `${first.weekday} ${first.day}–${last.weekday} ${last.day}`
        : `${first?.weekday ?? ""} ${first?.day ?? ""}`,
    period: later
      ? `in the ${weekOf}`
      : when === "today"
        ? "today"
        : when === "weekend"
          ? "this weekend"
          : "this week",
    weekOf,
    spanningOn: (date) => [
      ...(date === (later ? week.start : today) ? allWeek : []),
      ...onDays.filter((run) => run.dates.includes(date)),
    ],
  };
}

/** Every card of the week by its key, for the one a link picks. */
export function weekCards(week: EventWeek): ReadonlyMap<string, WeekCard> {
  return new Map(
    [...week.days.flatMap(dayItems).flatMap(itemCards), ...week.running].map(
      (card) => [card.key, card],
    ),
  );
}

/**
 * The day the reader is on, from their clock rather than the build's. A
 * cached page built yesterday still marks the right day; when the clock falls
 * outside the week, the week's own first day stands.
 */
export function weekToday(
  week: Pick<EventWeek, "days" | "today">,
  now: BuffaloClock | null,
): string {
  return now && week.days.some((day) => day.date === now.date)
    ? now.date
    : week.today;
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

function isOnNow(card: WeekCard, now: BuffaloClock | null): boolean {
  return isHappeningNow(
    {
      startDate: card.date,
      endDate: card.date,
      startMinutes: card.start,
      endMinutes: card.end,
    },
    now,
  );
}

export interface WeekNow {
  /** Minutes past midnight, when today is one of the week's days. */
  readonly minutes: number | null;
  readonly onNow: number;
  /** "Starts in 18 min", for the next start today. */
  readonly next: string | null;
  /** What a card says of itself: "On now" or "Starts in 18 min". */
  readonly statusOf: (card: WeekCard) => string | null;
}

/** What is on now and what starts next, by the reader's clock, on today. */
export function weekNow(
  days: readonly ShownDay[],
  now: BuffaloClock | null,
  today: string,
): WeekNow {
  const shown = days.find((day) => day.day.date === today);
  const cards =
    shown && now?.date === today
      ? [
          ...shown.allDay.flatMap(itemCards),
          ...[...shown.hours.values()].flat().flatMap(itemCards),
          ...shown.piles.flatMap((pile) => pile.cards),
        ]
      : [];
  const starts = cards.flatMap((card) =>
    now && card.start !== null && card.start > now.minutes ? [card.start] : [],
  );
  const nextStart = starts.length > 0 ? Math.min(...starts) : null;
  const next =
    now && nextStart !== null ? startsIn(nextStart - now.minutes) : null;
  return {
    minutes: now?.date === today ? now.minutes : null,
    onNow: cards.filter((card) => isOnNow(card, now)).length,
    next,
    statusOf: (card) =>
      isOnNow(card, now)
        ? "On now"
        : next !== null && card.date === now?.date && card.start === nextStart
          ? next
          : null,
  };
}
