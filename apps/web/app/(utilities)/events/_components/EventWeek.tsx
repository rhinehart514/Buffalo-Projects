"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import styles from "./EventWeek.module.css";

import { SaveSearchButton } from "@/alerts/SaveSearchButton";
import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import {
  filterChipClass,
  filterStripClass,
} from "@/components/patterns/IndexFilters";
import {
  PageCrumbs,
  SourceStamp,
  type SourceStampProps,
} from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CoverImage } from "@/components/ui/CoverImage";
import { eventsHref } from "@/events/eventsAddress";
import {
  type BuffaloClock,
  cardIsPast,
  useBuffaloClock,
  weekToday,
} from "@/events/useBuffaloClock";
import type {
  EventWeek as Week,
  WeekCard,
  WeekDay,
  WeekItem,
  WeekStack,
} from "@/events/week";
import {
  isFreeCard,
  WEEK_FOLD_AT,
  WEEK_WHEN,
  type WeekWhen,
  weekDatesFor,
} from "@/events/weekView";
import { cn } from "@/lib/utils";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** A search saved from Events watches events. */
const EVENT_LAYER = ["event"] as const;

/*
 * The week (picked 2026-12-09): seven days side by side, each night out a
 * white frame at its hour, a host's busy day folded into one pile, and the
 * pick opened in a floating inspector. It is a page in the shell's B-prime
 * parts: flat ground, the title and the week's number, chips on the right.
 * Narrow, it becomes one day at a time with the days as a strip.
 * `?when=today` and `?when=weekend` narrow it to those days; they replace
 * the old /tonight and /events/this-weekend pages. `?week=2027-01-04` is a
 * later week, Monday to Sunday: the same page with no today in it.
 */

const ONLY = ["builders", "free"] as const;
type Only = (typeof ONLY)[number];
const URL_OPTIONS = { history: "replace", scroll: false } as const;
/** Below this the inspector folds away and a card opens its own page. */
const DESKTOP = "(min-width: 900px)";

/** From this width the inspector can float on the left (EventWeek.module.css). */
const FLIPS = "(min-width: 1024px)";

export interface InspectorPlacement {
  readonly side: "left" | "right";
  /** Where the page bar ends: the inspector's top sits under it. */
  readonly below: number;
}

interface Span {
  readonly left: number;
  readonly right: number;
}

function overlap(a: Span, b: Span): number {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
}

/**
 * Where the inspector floats: under the sticky page bar, so its head is never
 * hidden behind it, and against whichever edge covers less of the picked
 * card (the right edge when they tie, or when the screen cannot flip it).
 */
export function placeInspector({
  card,
  width,
  leftEdge,
  rightEdge,
  barBottom,
  canFlip,
}: {
  readonly card: Span | null;
  readonly width: number;
  /** Where the first day starts: the left-hand inspector's edge. */
  readonly leftEdge: number;
  /** Where the board ends: the right-hand inspector's edge. */
  readonly rightEdge: number;
  readonly barBottom: number;
  readonly canFlip: boolean;
}): InspectorPlacement {
  const below = Math.max(0, Math.round(barBottom));
  if (!card || !canFlip) {
    return { side: "right", below };
  }
  const onRight = overlap(card, { left: rightEdge - width, right: rightEdge });
  const onLeft = overlap(card, { left: leftEdge, right: leftEdge + width });
  return { side: onRight > onLeft ? "left" : "right", below };
}

/**
 * The phone's day: the one asked for, else the first day with something that
 * matches (today first), so a filter never opens on an empty day when a later
 * one has matches; else today, else the first day shown.
 */
export function openingDay<
  T extends { readonly day: WeekDay; readonly count: number },
>(shown: readonly T[], dayParam: string | null, today: string): T {
  return (
    shown.find((day) => day.day.date === dayParam) ??
    shown.find((day) => day.day.date === today && day.count > 0) ??
    shown.find((day) => day.day.date >= today && day.count > 0) ??
    shown.find((day) => day.day.date === today) ??
    shown[0]!
  );
}

/** The bar's counts, the span of days being looked at first: a phone shows one. */
export function orderFigures<
  F extends {
    readonly when: WeekWhen | null;
    readonly label: string;
    readonly value: number;
  },
>(
  figures: readonly F[],
  when: WeekWhen | null,
): { label: string; value: number }[] {
  const active = figures.find((figure) => figure.when === when);
  return [
    ...(active ? [active] : []),
    ...figures.filter((figure) => figure !== active),
  ].map(({ label, value }) => ({ label, value }));
}

function cardsOf(item: WeekItem): readonly WeekCard[] {
  return item.kind === "card" ? [item.card] : item.stack.cards;
}

function itemStart(item: WeekItem): number {
  return (item.kind === "card" ? item.card.start : item.stack.start) ?? -1;
}

function keyOf(item: WeekItem): string {
  return item.kind === "card" ? item.card.key : item.stack.key;
}

/** "week of Jan 4" as a label: "Week of Jan 4". */
function sentence(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function hourLabel(hour: number): string {
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12} ${suffix}`;
}

function clock(minutes: number, withSuffix = true): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  const time = minute
    ? `${hour % 12 || 12}:${String(minute).padStart(2, "0")}`
    : `${hour % 12 || 12}`;
  return withSuffix ? `${time} ${hour >= 12 ? "PM" : "AM"}` : time;
}

/** "6–8 PM", "11 AM–1 PM", or "7 PM" when the host gave no end. */
function shortTime(card: WeekCard): string {
  if (card.start === null) {
    return "All day";
  }
  if (card.end === null) {
    return clock(card.start);
  }
  const sameHalf = card.start < 720 === card.end < 720;
  return `${clock(card.start, !sameHalf)}–${clock(card.end)}`;
}

/** The words of a search (`?q=`), lowercased; none when there is none. */
function searchWords(query: string | null): readonly string[] {
  return (query ?? "").toLocaleLowerCase().split(/\s+/u).filter(Boolean);
}

/** Every word must appear in the name, host, venue or a topic. */
function matchesWords(card: WeekCard, words: readonly string[]): boolean {
  if (!words.length) {
    return true;
  }
  const text =
    `${card.name} ${card.host} ${card.venue ?? ""} ${card.topics.join(" ")}`.toLocaleLowerCase();
  return words.every((word) => text.includes(word));
}

function matches(
  card: WeekCard,
  only: Only | null,
  words: readonly string[] = [],
): boolean {
  const kind =
    only === "builders"
      ? card.forBuilders
      : only === "free"
        ? isFreeCard(card)
        : true;
  return kind && matchesWords(card, words);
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
  if (days.length < 2) {
    return [];
  }
  const seen = new Map<string, { card: WeekCard; dates: string[] }>();
  for (const day of days) {
    for (const item of day.allDay) {
      for (const card of cardsOf(item)) {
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
  }
  return [...seen.values()].filter((run) => run.dates.length > 1);
}

/** "Mon–Fri" for days in a row, else "5 days". */
function runDays(dates: readonly string[], days: readonly WeekDay[]): string {
  const at = dates.map((date) => days.findIndex((day) => day.date === date));
  const consecutive = at.every(
    (index, position) => position === 0 || index === at[position - 1]! + 1,
  );
  const first = days[at[0]!];
  const last = days[at.at(-1)!];
  return consecutive && first && last
    ? `${first.weekday}–${last.weekday}`
    : `${dates.length} days`;
}

/** "Starts in 18 min", "Starts in 2 hr". */
function startsIn(minutes: number): string {
  return minutes < 60
    ? `Starts in ${Math.max(1, minutes)} min`
    : `Starts in ${Math.round(minutes / 60)} hr`;
}

/** Under way by the reader's clock: started, and its published end ahead. */
function isOnNow(card: WeekCard, now: BuffaloClock | null): boolean {
  return (
    now !== null &&
    card.date === now.date &&
    card.start !== null &&
    card.end !== null &&
    card.start <= now.minutes &&
    now.minutes < card.end
  );
}

interface Shown {
  readonly day: WeekDay;
  readonly allDay: readonly WeekItem[];
  readonly hours: ReadonlyMap<number, readonly WeekItem[]>;
  /** A host's busy day, folded into the day's one "+N more" line. */
  readonly piles: readonly WeekStack[];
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
  fold = false,
): Shown {
  const piles: WeekStack[] = [];
  const allDay: WeekItem[] = [];
  const byHour = new Map<number, WeekItem[]>();
  const items = [...day.allDay, ...Object.values(day.hours).flat()];
  // Placed after narrowing: a card that left a pile goes back to its hour.
  for (const item of items.flatMap((each) => narrow(each, keep))) {
    if (item.kind === "stack" && fold) {
      piles.push(item.stack);
    } else if (item.kind === "stack" || item.card.start === null) {
      allDay.push(item);
    } else {
      const hour = Math.floor(item.card.start / 60);
      byHour.set(hour, [...(byHour.get(hour) ?? []), item]);
    }
  }
  const hours = new Map<number, readonly WeekItem[]>(
    [...byHour.entries()]
      .sort(([a], [b]) => a - b)
      .map(([hour, kept]) => [
        hour,
        kept.sort((a, b) => itemStart(a) - itemStart(b)),
      ]),
  );
  const count =
    [...allDay, ...[...hours.values()].flat()].reduce(
      (sum, item) => sum + cardsOf(item).length,
      0,
    ) + piles.reduce((sum, pile) => sum + pile.cards.length, 0);
  return { day, allDay, hours, piles, count };
}

interface WeekProps {
  readonly week: Week;
  readonly calendarPath: string;
  readonly mapPath: string;
  /** Whose word the week is and when we last checked: `SourceStamp`. */
  readonly stamp?: SourceStampProps | undefined;
  /** A week still to come, opened by `?week=`: no today, no weekend chip. */
  readonly later?: boolean;
  /** How many were first listed this week: the chip to `?new=1`. */
  readonly newCount?: number;
}

/** The pick, the filter, the days shown and the phone's day: in the address. */
interface WeekState {
  readonly only: Only | null;
  readonly setOnly: (value: Only | null) => void;
  readonly when: WeekWhen | null;
  readonly setWhen: (value: WeekWhen | null) => void;
  readonly selected: string | null;
  readonly setSelected: (value: string | null) => void;
  readonly dayParam: string | null;
  readonly setDay: (value: string | null) => void;
  /** A search from the bar at the foot of the page (`?q=`). */
  readonly query: string | null;
  readonly setQuery: (value: string | null) => void;
}

/** Before the address is read: the whole week, nothing picked. */
const PLAIN: WeekState = {
  only: null,
  setOnly: () => undefined,
  when: null,
  setWhen: () => undefined,
  selected: null,
  setSelected: () => undefined,
  dayParam: null,
  setDay: () => undefined,
  query: null,
  setQuery: () => undefined,
};

/*
 * /events is prerendered, and reading the address needs a Suspense boundary.
 * Its fallback is the same week with nothing picked, so the static page and
 * crawlers still get every event.
 */
export function EventWeek(props: WeekProps) {
  return (
    <Suspense fallback={<WeekBody {...props} state={PLAIN} />}>
      <AddressedWeek {...props} />
    </Suspense>
  );
}

function AddressedWeek(props: WeekProps) {
  const [only, setOnly] = useQueryState(
    "only",
    parseAsStringLiteral(ONLY).withOptions(URL_OPTIONS),
  );
  const [when, setWhen] = useQueryState(
    "when",
    parseAsStringLiteral(WEEK_WHEN).withOptions(URL_OPTIONS),
  );
  const [selected, setSelected] = useQueryState(
    "e",
    parseAsString.withOptions(URL_OPTIONS),
  );
  const [dayParam, setDay] = useQueryState(
    "day",
    parseAsString.withOptions(URL_OPTIONS),
  );
  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withOptions(URL_OPTIONS),
  );
  return (
    <WeekBody
      {...props}
      state={{
        only,
        setOnly: (value) => void setOnly(value),
        when,
        // Another span of days starts again on its first day.
        setWhen: (value) => {
          void setWhen(value);
          void setDay(null);
        },
        selected,
        setSelected: (value) => void setSelected(value),
        dayParam,
        setDay: (value) => void setDay(value),
        query,
        setQuery: (value) => void setQuery(value),
      }}
    />
  );
}

function WeekBody({
  week,
  calendarPath,
  mapPath,
  stamp,
  later = false,
  newCount = 0,
  state,
}: WeekProps & { readonly state: WeekState }) {
  const {
    only,
    setOnly,
    setWhen,
    selected,
    setSelected,
    dayParam,
    setDay,
    query,
    setQuery,
  } = state;
  const when = later ? null : state.when;
  const words = useMemo(() => searchWords(query), [query]);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  // Today comes from the reader's clock, not the build's: /events is cached,
  // and a page built before midnight must not call yesterday TODAY.
  const now = useBuffaloClock();
  const today = later ? "" : weekToday(week, now);
  const weekOf = `week of ${formatBuffaloDate(week.start, { month: "short", year: undefined })}`;
  const nowToday = now?.date === today ? now.minutes : null;

  const { shown, runs } = useMemo(() => {
    const keep = (card: WeekCard) => matches(card, only, words);
    const dates = new Set(weekDatesFor(week, when, today));
    const days = week.days.filter((day) => dates.has(day.date));
    const fold = only === null && words.length === 0;
    // An untimed event on several days is listed once, above the days; each
    // day still counts it.
    const runs = repeatedRuns(days, keep);
    const repeated = new Set(runs.map((run) => sameEvent(run.card)));
    const keepOnce = (card: WeekCard) =>
      keep(card) && !(card.start === null && repeated.has(sameEvent(card)));
    return {
      runs,
      shown: days.map((day) => ({
        ...showDay(day, keepOnce, fold),
        count: showDay(day, keep).count,
      })),
    };
  }, [week, only, words, when, today]);
  const nowHour = nowToday === null ? null : Math.floor(nowToday / 60);
  // The hour it is now always has a row, so today shows where now falls.
  const hours = useMemo(() => {
    const set = new Set<number>(nowHour === null ? [] : [nowHour]);
    for (const day of shown) {
      for (const hour of day.hours.keys()) {
        set.add(hour);
      }
    }
    return [...set].sort((a, b) => a - b);
  }, [shown, nowHour]);
  const total = shown.reduce((sum, day) => sum + day.count, 0);
  // What is on now and what starts next, by the reader's clock, on today.
  const { onNow, nextStart } = useMemo(() => {
    const todayShown = shown.find((day) => day.day.date === today);
    if (!now || !todayShown || now.date !== today) {
      return { onNow: 0, nextStart: null };
    }
    const cards = [
      ...todayShown.allDay.flatMap(cardsOf),
      ...[...todayShown.hours.values()].flat().flatMap(cardsOf),
      ...todayShown.piles.flatMap((pile) => pile.cards),
    ];
    const later = cards
      .map((card) => card.start)
      .filter(
        (start): start is number => start !== null && start > now.minutes,
      );
    return {
      onNow: cards.filter((card) => isOnNow(card, now)).length,
      nextStart: later.length ? Math.min(...later) : null,
    };
  }, [shown, now, today]);
  const statusOf = (card: WeekCard): string | null =>
    isOnNow(card, now)
      ? "On now"
      : now &&
          card.date === now.date &&
          card.start === nextStart &&
          nextStart !== null
        ? startsIn(nextStart - now.minutes)
        : null;
  // The three numbers beside the title, each counted from the whole week
  // through the same filter as the days shown.
  const figures = useMemo(() => {
    const keep = (card: WeekCard) => matches(card, only, words);
    const counts = new Map(
      week.days.map((day) => [day.date, showDay(day, keep).count]),
    );
    const sum = (dates: readonly string[]) =>
      dates.reduce((all, date) => all + (counts.get(date) ?? 0), 0);
    const weekDates = weekDatesFor(week, null, today);
    if (later) {
      return [{ label: sentence(weekOf), value: sum(weekDates) }];
    }
    const weekendDates = weekDatesFor(week, "weekend", today);
    return orderFigures(
      [
        { when: null, label: "This week", value: sum(weekDates) },
        { when: "today", label: "Today", value: counts.get(today) ?? 0 },
        // A week with no weekend left in it shows no weekend figure.
        ...(weekendDates.length < weekDates.length
          ? [
              {
                when: "weekend" as const,
                label: "This weekend",
                value: sum(weekendDates),
              },
            ]
          : []),
      ],
      when,
    );
  }, [week, only, words, today, when, later, weekOf]);
  const listed = shown.reduce((sum, { day }) => sum + day.count, 0);
  const first = shown[0]?.day;
  const last = shown.at(-1)?.day;
  const span =
    first && last && first.date !== last.date
      ? `${first.weekday} ${first.day}–${last.weekday} ${last.day}`
      : `${first?.weekday ?? ""} ${first?.day ?? ""}`;
  const period = later
    ? `in the ${weekOf}`
    : when === "today"
      ? "today"
      : when === "weekend"
        ? "this weekend"
        : "this week";
  const running = week.running.filter((card) => matches(card, only, words));
  const allWeek = [
    ...running.map((card) => ({ card, when: "All week" })),
    ...runs.map((run) => ({
      card: run.card,
      when: runDays(run.dates, week.days),
    })),
  ];

  const byKey = useMemo(() => {
    const map = new Map<string, WeekItem>();
    for (const day of week.days) {
      for (const item of [...day.allDay, ...Object.values(day.hours).flat()]) {
        map.set(keyOf(item), item);
        for (const card of cardsOf(item)) {
          map.set(card.key, { kind: "card", card });
        }
      }
    }
    for (const card of week.running) {
      map.set(card.key, { kind: "card", card });
    }
    return map;
  }, [week]);
  const picked = selected ? (byKey.get(selected) ?? null) : null;
  const pickedDay = picked
    ? week.days.findIndex((day) => day.date === cardsOf(picked)[0]?.date)
    : -1;

  const phoneDay = openingDay(shown, dayParam, today);

  // On a phone a run sits on each of its days, since one day shows at a time.
  const phoneRuns = [
    ...(phoneDay.day.date === (later ? week.start : today)
      ? running.map((card) => ({ card, when: "All week" }))
      : []),
    ...runs
      .filter((run) => run.dates.includes(phoneDay.day.date))
      .map((run) => ({ card: run.card, when: runDays(run.dates, week.days) })),
  ];

  // The inspector floats under the page bar, never behind it, on the side
  // away from the picked card, so it covers neither.
  const inspectorRef = useRef<HTMLElement>(null);
  const [placement, setPlacement] = useState<InspectorPlacement>({
    side: "right",
    below: 0,
  });
  useLayoutEffect(() => {
    const aside = inspectorRef.current;
    if (!selected || !aside) {
      return;
    }
    const card = [
      ...document.querySelectorAll<HTMLElement>("[data-selected]"),
    ].find((element) => element.getBoundingClientRect().width > 0);
    const bar = document.querySelector("[data-page-bar]");
    const firstDay = document.querySelector("[data-day-head]");
    const board = firstDay?.closest("[role=region]")?.parentElement;
    setPlacement(
      placeInspector({
        card: card?.getBoundingClientRect() ?? null,
        width: aside.getBoundingClientRect().width,
        leftEdge: firstDay?.getBoundingClientRect().left ?? 0,
        rightEdge: Math.min(
          board?.getBoundingClientRect().right ?? window.innerWidth,
          window.innerWidth,
        ),
        barBottom: bar?.getBoundingClientRect().bottom ?? 0,
        canFlip: window.matchMedia(FLIPS).matches,
      }),
    );
  }, [selected, shown]);

  // Escape lets go of the pick.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && selected) {
        void setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, setSelected]);

  /** On a desktop a card opens in the inspector; on a phone, its page. */
  const select = (key: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0 ||
      !window.matchMedia(DESKTOP).matches
    ) {
      return;
    }
    event.preventDefault();
    void setSelected(selected === key ? null : key);
  };
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });

  const renderItem = (item: WeekItem): ReactNode =>
    item.kind === "card" ? (
      <Card
        key={item.card.key}
        card={item.card}
        selected={selected === item.card.key}
        dim={cardIsPast(item.card, now)}
        status={statusOf(item.card)}
        onSelect={select(item.card.key)}
      />
    ) : (
      <Stack
        key={item.stack.key}
        stack={item.stack}
        open={open.has(item.stack.key)}
        onToggle={() => toggle(item.stack.key)}
        selected={selected}
        onSelect={select}
        now={now}
        statusOf={statusOf}
      />
    );

  const renderPiles = (date: string, piles: readonly WeekStack[]): ReactNode =>
    piles.length > 0 ? (
      <Piles
        key={`piles:${date}`}
        piles={piles}
        open={open.has(`piles:${date}`)}
        onToggle={() => toggle(`piles:${date}`)}
        renderItem={renderItem}
      />
    ) : null;

  const searched = words.length > 0;
  const filtered = only !== null || searched;
  // Letting go of a filter drops the search first, then the kind.
  const showEverything = () => {
    if (searched) {
      setQuery(null);
    }
    setOnly(null);
  };

  const nothing = total === 0 && running.length === 0;

  return (
    <div
      className={styles["page"]}
      data-picked={picked ? "" : undefined}
      style={{ "--days": shown.length } as CSSProperties}
    >
      <PageCrumbs
        crumbs={[{ label: "Buffalo Projects", href: "/" }]}
        title={
          searched ? `Events matching “${query?.trim()}”` : "Events in Buffalo"
        }
        figures={figures.map((figure) => ({
          label: figure.label,
          value: figure.value.toLocaleString("en-US"),
        }))}
        actions={
          <>
            <Link href={mapPath}>Map</Link>
            <a href={calendarPath}>Add to calendar</a>
          </>
        }
      />
      <header className={styles["head"]}>
        <div className={styles["lede"]}>
          <p className={styles["voice"]}>Worth leaving the house for.</p>
          {stamp ? <SourceStamp {...stamp} /> : null}
        </div>
        <div className={cn(filterStripClass, styles["show"])}>
          <div role="group" aria-label="When" className={styles["chips"]}>
            {later ? (
              <>
                <Link href={eventsHref({ only })} className={filterChipClass}>
                  This week
                </Link>
                <Link
                  href={eventsHref({ week: week.start, only })}
                  className={filterChipClass}
                  aria-current="page"
                >
                  {sentence(weekOf)}
                </Link>
              </>
            ) : (
              (
                [
                  [null, "This week"],
                  ["today", "Today"],
                  ["weekend", "This weekend"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  variant="surface"
                  key={label}
                  type="button"
                  className={filterChipClass}
                  aria-pressed={when === value}
                  onClick={() => setWhen(value)}
                >
                  {label}
                </Button>
              ))
            )}
          </div>
          <div role="group" aria-label="Show" className={styles["chips"]}>
            {(
              [
                [null, "Everything"],
                ["builders", "For builders"],
                ["free", "Free"],
              ] as const
            ).map(([value, label]) => (
              <Button
                variant="surface"
                key={label}
                type="button"
                className={filterChipClass}
                aria-pressed={only === value}
                onClick={() => void setOnly(value)}
              >
                {label}
              </Button>
            ))}
            {newCount > 0 ? (
              <Link href="/events?new=1" className={filterChipClass}>
                New this week <span>{newCount.toLocaleString("en-US")}</span>
              </Link>
            ) : null}
          </div>
          {searched && query ? (
            <SaveSearchButton worded query={query} layers={EVENT_LAYER} />
          ) : null}
        </div>
        <p className={styles["figure"]}>
          {/* Only the count is announced: the clock below changes each minute. */}
          <span aria-live="polite">
            {filtered
              ? `${total.toLocaleString("en-US")} of ${listed.toLocaleString("en-US")} `
              : ""}
            {/* A later week's chip already names it: only its days are left. */}
            {later && !filtered
              ? span
              : `${filtered ? period : sentence(period)} · ${span}`}
          </span>
          {onNow > 0 || nextStart !== null ? (
            <span className={styles["nowNext"]}>
              {[
                onNow > 0 ? `${onNow.toLocaleString("en-US")} on now` : null,
                nextStart !== null && now
                  ? `next ${startsIn(nextStart - now.minutes).toLocaleLowerCase()}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : null}
        </p>
      </header>

      {nothing ? (
        <Empty
          headingAs="h2"
          title={
            searched
              ? `Nothing ${period} matches “${query?.trim()}”`
              : filtered
                ? `Nothing ${only === "free" ? "free" : "for builders"} ${period}`
                : `Nothing listed ${period}`
          }
          action={
            <span className={styles["chips"]}>
              {filtered || when !== null ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => (filtered ? showEverything() : setWhen(null))}
                >
                  {filtered ? "Show everything" : "Show the whole week"}
                </Button>
              ) : null}
              {searched && query ? (
                <ButtonLink
                  variant="ghost"
                  size="sm"
                  render={
                    <Link
                      href={`${mapPath}&q=${encodeURIComponent(query.trim())}`}
                    />
                  }
                >
                  Search every date
                </ButtonLink>
              ) : null}
            </span>
          }
        />
      ) : (
        <div className={styles["board"]}>
          {/* Desktop: the week. */}
          <div className={styles["scroller"]}>
            <div
              className={styles["week"]}
              aria-label={`Events ${period}, by day and hour`}
              role="region"
            >
              <div className={styles["row"]} data-head="">
                <span className={styles["ruler"]} />
                {shown.map(({ day, count }) => (
                  <div
                    key={day.date}
                    className={styles["dayHead"]}
                    data-day-head=""
                    data-today={day.date === today ? "" : undefined}
                    aria-label={`${day.label}, ${count} events`}
                  >
                    <span className={styles["weekday"]}>
                      {day.date === today ? "Today" : day.weekday}
                    </span>
                    <b>{day.day}</b>
                    <span className={styles["count"]}>{count}</span>
                  </div>
                ))}
              </div>

              {allWeek.length > 0 ? (
                <div className={styles["running"]}>
                  <span className={styles["label"]}>On several days</span>
                  <ul
                    className={styles["runs"]}
                    aria-label={`${allWeek.length} events on several days, each listed once`}
                  >
                    {allWeek.map(({ card, when: days }) => (
                      <li key={card.key}>
                        <a
                          href={card.path}
                          className={styles["run"]}
                          data-selected={selected === card.key ? "" : undefined}
                          onClick={select(card.key)}
                        >
                          <b>{card.name}</b>
                          <span>
                            {card.host} · {days}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {shown.some((day) => day.allDay.length + day.piles.length > 0) ? (
                <div className={styles["row"]}>
                  <span className={styles["ruler"]}>All day</span>
                  {shown.map(({ day, allDay, piles }) => (
                    <div
                      key={day.date}
                      className={styles["cell"]}
                      data-today={day.date === today ? "" : undefined}
                    >
                      {allDay.map((item) => renderItem(item))}
                      {renderPiles(day.date, piles)}
                    </div>
                  ))}
                </div>
              ) : null}

              {hours.map((hour) => (
                <div key={hour} className={styles["row"]}>
                  <span className={styles["ruler"]}>{hourLabel(hour)}</span>
                  {shown.map(({ day, hours: byHour }) => {
                    const isToday = day.date === today;
                    const items = byHour.get(hour) ?? [];
                    const showNow = isToday && nowHour === hour;
                    return (
                      <div
                        key={day.date}
                        className={styles["cell"]}
                        data-today={isToday ? "" : undefined}
                      >
                        {showNow ? (
                          <>
                            {items
                              .filter((item) => itemStart(item) < nowToday!)
                              .map((item) => renderItem(item))}
                            <NowLine minutes={nowToday!} />
                            {items
                              .filter((item) => itemStart(item) >= nowToday!)
                              .map((item) => renderItem(item))}
                          </>
                        ) : (
                          items.map((item) => renderItem(item))
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Phone: one day at a time. */}
          <div className={styles["phone"]}>
            {shown.length > 1 ? (
              <nav className={styles["strip"]} aria-label={`Days ${period}`}>
                {shown.map(({ day, count }) => (
                  <Button
                    variant="surface"
                    key={day.date}
                    type="button"
                    className={styles["stripDay"]}
                    aria-pressed={day.date === phoneDay.day.date}
                    onClick={() =>
                      void setDay(
                        day.date === openingDay(shown, null, today).day.date
                          ? null
                          : day.date,
                      )
                    }
                  >
                    <span>{day.date === today ? "Today" : day.weekday}</span>
                    <b>{day.day}</b>
                    <span className={styles["count"]}>{count}</span>
                  </Button>
                ))}
              </nav>
            ) : null}
            <h2 className={styles["phoneDay"]}>{phoneDay.day.label}</h2>
            <ol className={styles["list"]}>
              {phoneDay.allDay.length + phoneDay.piles.length > 0 ? (
                <li className={styles["listRow"]}>
                  <span className={styles["listTime"]}>All day</span>
                  <div className={styles["listItems"]}>
                    {phoneDay.allDay.map((item) => renderItem(item))}
                    {renderPiles(phoneDay.day.date, phoneDay.piles)}
                  </div>
                </li>
              ) : null}
              {[...phoneDay.hours.entries()]
                .sort(([a], [b]) => a - b)
                .map(([hour, items]) => (
                  <li key={hour} className={styles["listRow"]}>
                    <span className={styles["listTime"]}>
                      {hourLabel(hour)}
                    </span>
                    <div className={styles["listItems"]}>
                      {items.map((item) => renderItem(item))}
                    </div>
                  </li>
                ))}
              {/* What runs all week goes under the day's own events, so a
                phone opens on what happens today, not the same library
                programs every day. */}
              {phoneRuns.length > 0 ? (
                <li className={styles["listRow"]}>
                  <span className={styles["listTime"]}>Several days</span>
                  <div className={styles["listItems"]}>
                    {phoneRuns.map(({ card, when: days }) => (
                      <Card
                        key={card.key}
                        card={card}
                        selected={false}
                        dim={false}
                        note={days}
                      />
                    ))}
                  </div>
                </li>
              ) : null}
            </ol>
            {phoneDay.count === 0 ? (
              <p className={styles["empty"]}>
                Nothing {filtered ? "that matches " : ""}on{" "}
                {phoneDay.day.label.split(",")[0]}.
              </p>
            ) : null}
          </div>

          {picked?.kind === "card" ? (
            <aside
              ref={inspectorRef}
              className={styles["inspector"]}
              data-side={placement.side === "left" ? "left" : undefined}
              style={
                {
                  "--layout-nav-offset": `${placement.below}px`,
                } as CSSProperties
              }
              aria-label="Selected event"
            >
              <CardInspector
                card={picked.card}
                topics={week.topics}
                day={week.days[pickedDay]}
                running={week.running.some(
                  (card) => card.key === picked.card.key,
                )}
                onClose={() => void setSelected(null)}
              />
            </aside>
          ) : null}
        </div>
      )}
    </div>
  );
}

function NowLine({ minutes }: { minutes: number }) {
  return (
    <div className={styles["now"]} aria-hidden="true">
      <span>Now {clock(minutes)}</span>
    </div>
  );
}

function Card({
  card,
  selected,
  dim,
  status = null,
  note = null,
  onSelect,
}: {
  card: WeekCard;
  selected: boolean;
  dim: boolean;
  /** "On now" or "Starts in 18 min", by the reader's clock. */
  status?: string | null;
  /** Which days a run is on: "Mon–Fri". */
  note?: string | null;
  onSelect?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <a
      href={card.path}
      className={styles["card"]}
      data-week-card=""
      data-selected={selected ? "" : undefined}
      data-past={dim ? "" : undefined}
      data-builders={card.forBuilders ? "" : undefined}
      data-live={status === "On now" ? "" : undefined}
      onClick={onSelect}
    >
      <span className={styles["time"]}>
        {card.start === null ? null : shortTime(card)}
        {status ? <i className={styles["status"]}>{status}</i> : null}
        {note ? <i className={styles["tag"]}>{note}</i> : null}
        {isFreeCard(card) ? <i className={styles["tag"]}>Free</i> : null}
      </span>
      <span className={styles["cardMain"]}>
        <b className={styles["cardName"]}>{card.name}</b>
        {card.imagePath ? (
          <span className={styles["thumb"]}>
            <CoverImage src={card.imagePath} host={card.host} sizes="36px" />
          </span>
        ) : null}
      </span>
      <span className={styles["host"]}>{card.host}</span>
    </a>
  );
}

function Stack({
  stack,
  open,
  onToggle,
  selected,
  onSelect,
  now,
  statusOf,
}: {
  stack: WeekStack;
  open: boolean;
  onToggle: () => void;
  selected: string | null;
  onSelect: (key: string) => (event: MouseEvent<HTMLAnchorElement>) => void;
  now: BuffaloClock | null;
  statusOf: (card: WeekCard) => string | null;
}) {
  const times = stack.cards
    .map((card) => card.start)
    .filter((start): start is number => start !== null);
  const span =
    times.length === 0
      ? "All day"
      : times.length === 1 || Math.min(...times) === Math.max(...times)
        ? clock(Math.min(...times))
        : `${clock(Math.min(...times))}–${clock(Math.max(...times))}`;
  return (
    <div className={styles["stack"]} data-open={open ? "" : undefined}>
      {/* A pile says what it holds: how many, from whom, and when. */}
      <Button
        variant="surface"
        className={styles["stackHead"]}
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className={styles["time"]}>{span}</span>
        <b className={styles["stackName"]}>
          {stack.cards.length} events from {stack.host}
        </b>
        <span className={styles["stackHint"]}>
          {open ? "Hide them" : `Show all ${stack.cards.length}`}
        </span>
      </Button>
      {open ? (
        <div className={styles["stackCards"]}>
          {stack.cards.map((card) => (
            <Card
              key={card.key}
              card={card}
              selected={selected === card.key}
              dim={cardIsPast(card, now)}
              status={statusOf(card)}
              onSelect={onSelect(card.key)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** A day's host piles as one line: how many more, and from whom on hover. */
function Piles({
  piles,
  open,
  onToggle,
  renderItem,
}: {
  piles: readonly WeekStack[];
  open: boolean;
  onToggle: () => void;
  renderItem: (item: WeekItem) => ReactNode;
}) {
  const total = piles.reduce((sum, pile) => sum + pile.cards.length, 0);
  const hosts = piles.map((pile) => pile.host).join(", ");
  return (
    <div className={styles["piles"]} data-open={open ? "" : undefined}>
      <Button
        variant="surface"
        className={styles["pilesHead"]}
        aria-expanded={open}
        title={`${total} more events from ${hosts}`}
        onClick={onToggle}
      >
        {open ? `Hide ${total}` : `+${total} more`}
      </Button>
      {open ? piles.map((stack) => renderItem({ kind: "stack", stack })) : null}
    </div>
  );
}

function Close({ onClose }: { onClose: () => void }) {
  return (
    <Button
      variant="surface"
      className={styles["close"]}
      onClick={onClose}
      aria-label="Close"
    >
      Esc
    </Button>
  );
}

function CardInspector({
  card,
  topics,
  day,
  running,
  onClose,
}: {
  card: WeekCard;
  topics: Week["topics"];
  day: WeekDay | undefined;
  running: boolean;
  onClose: () => void;
}) {
  return (
    <div className={styles["inspect"]}>
      <div className={styles["inspectHead"]}>
        <span className={styles["label"]}>
          {running ? "All week" : `${day?.weekday ?? ""} ${day?.day ?? ""}`}
          {!running && card.start !== null ? ` · ${shortTime(card)}` : ""}
        </span>
        <Close onClose={onClose} />
      </div>
      {card.imagePath ? (
        <div className={styles["poster"]}>
          <CoverImage src={card.imagePath} host={card.host} sizes="288px" />
        </div>
      ) : null}
      <h2 className={styles["inspectName"]}>
        <Link href={card.path}>{card.name}</Link>
      </h2>
      <dl className={styles["facts"]}>
        <dt>When</dt>
        <dd>
          {running
            ? card.schedule
            : `${day?.label ?? ""}${card.timeLabel ? `, ${card.timeLabel}` : ""}`}
        </dd>
        {card.venue ? (
          <>
            <dt>Where</dt>
            <dd>{card.venue}</dd>
          </>
        ) : null}
        <dt>Host</dt>
        <dd>
          {card.hostPath ? (
            <Link href={card.hostPath}>{card.host}</Link>
          ) : (
            card.host
          )}
        </dd>
        {isFreeCard(card) || card.admission === "paid" ? (
          <>
            <dt>Cost</dt>
            <dd>{isFreeCard(card) ? "Free" : "Ticketed"}</dd>
          </>
        ) : null}
        {card.source ? (
          <>
            <dt>Source</dt>
            <dd>
              {card.source}, checked{" "}
              {new Date(card.checkedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                timeZone: "America/New_York",
              })}
            </dd>
          </>
        ) : null}
      </dl>
      {card.topics.length > 0 ? (
        <ul className={styles["topics"]}>
          {card.topics.flatMap((slug) => {
            const topic = topics[slug];
            return topic ? (
              <li key={slug}>
                <Link href={topic.path}>{topic.label}</Link>
              </li>
            ) : (
              []
            );
          })}
        </ul>
      ) : null}
      <div className={styles["actions"]}>
        {card.organizerUrl ? (
          <ButtonLink
            size="sm"
            href={card.organizerUrl}
            target="_blank"
            rel="noopener"
          >
            Register with the host ↗
          </ButtonLink>
        ) : null}
        <ButtonLink
          size="sm"
          variant="secondary"
          render={<Link href={card.path} />}
        >
          Open the event page
        </ButtonLink>
      </div>
    </div>
  );
}
