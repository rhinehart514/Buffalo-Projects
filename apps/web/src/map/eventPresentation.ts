import type { PublicMapFieldItem, PublicMapItem } from "./types";

import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

type PublicMapTemporalItem = PublicMapFieldItem | PublicMapItem;

const BUFFALO_CLOCK_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const EVENT_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const EVENT_HOUR_FORMATTER = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  timeZone: "UTC",
});
const EVENT_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

function addLocalDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function buffaloLocalClock(now: Date): { date: string; minutes: number } {
  const parts = BUFFALO_CLOCK_FORMATTER.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minutes: Number(part("hour")) * 60 + Number(part("minute")),
  };
}

function localMinuteValue(date: string, minutes: number): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 60_000) + minutes;
}

export type EventTimeScope = "upcoming" | "now" | "today" | "week";
/** Within each time group: soonest first, or most useful to builders first. */
export type EventOrder = "soonest" | "builder-fit";
export type EventTemporalState =
  | "happening"
  | "soon"
  | "later-today"
  | "tomorrow"
  | "week"
  | "later"
  | "undated"
  | "earlier";

export interface EventTimePresentation {
  state: EventTemporalState;
  exactLabel: string;
  relativeLabel: string | null;
  markerLabel: string | null;
  startValue: number;
  countdownProgress: number;
}

export interface EventResultGroup<
  TItem extends PublicMapTemporalItem = PublicMapTemporalItem,
> {
  id: EventTemporalState;
  label: string;
  detail: string | null;
  items: TItem[];
}

const GROUP_DETAILS: ReadonlyArray<{
  id: EventTemporalState;
  label: string;
  detail: string | null;
}> = [
  { id: "happening", label: "Happening now", detail: null },
  { id: "soon", label: "Starting soon", detail: "Next 2 hours" },
  { id: "later-today", label: "Later today", detail: null },
  { id: "tomorrow", label: "Tomorrow", detail: null },
  { id: "week", label: "This week", detail: null },
  { id: "later", label: "Later", detail: null },
  { id: "undated", label: "Date not announced", detail: null },
  { id: "earlier", label: "Earlier today", detail: null },
];

function formatTime(minutes: number): string {
  const date = new Date(Date.UTC(2026, 0, 1, 0, minutes));
  return (
    minutes % 60 === 0 ? EVENT_HOUR_FORMATTER : EVENT_TIME_FORMATTER
  ).format(date);
}

function formatDate(date: string, today: string): string {
  if (date === today) {
    return "Today";
  }
  if (date === addLocalDays(today, 1)) {
    return "Tomorrow";
  }
  return EVENT_DATE_FORMATTER.format(new Date(`${date}T12:00:00Z`));
}

/** Longest span still read as one continuous event, such as a weekend festival. */
const MAX_CONTINUOUS_DAYS = 3;

function relativeMinutes(minutes: number): string {
  if (minutes < 60) {
    return `in ${Math.max(minutes, 1)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder === 0 ? `in ${hours} hr` : `in ${hours} hr ${remainder} min`;
}

function dateDistance(date: string, today: string): number {
  return Math.round(
    (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) /
      86_400_000,
  );
}

export function eventTimePresentation(
  item: PublicMapTemporalItem,
  now: Date,
): EventTimePresentation | null {
  if (item.kind !== "event") {
    return null;
  }
  const clock = buffaloLocalClock(now);
  const timing = item.eventTiming;
  if (!timing) {
    return {
      state: "undated",
      exactLabel:
        "eventDateLabel" in item
          ? (item.eventDateLabel ?? "Date not announced")
          : (item.facts[0] ?? "Date not announced"),
      relativeLabel: null,
      markerLabel: null,
      startValue: Number.MAX_SAFE_INTEGER,
      countdownProgress: 0,
    };
  }

  const startMinutes = timing.startMinutes;
  const endMinutes = timing.endMinutes;
  const nowValue = localMinuteValue(clock.date, clock.minutes);
  const startValue = localMinuteValue(timing.startDate, startMinutes ?? 0);
  const endValue = localMinuteValue(timing.endDate, endMinutes ?? 24 * 60);
  const exactLabel =
    startMinutes === null
      ? formatDate(timing.startDate, clock.date)
      : `${formatDate(timing.startDate, clock.date)} · ${formatTime(startMinutes)}`;

  // A run of weeks (a play's season) is not one session: its published span
  // says nothing about which nights are performances, so it is never "now".
  const run =
    dateDistance(timing.endDate, timing.startDate) > MAX_CONTINUOUS_DAYS;
  if (run && startValue <= nowValue && timing.endDate >= clock.date) {
    return {
      state: "week",
      exactLabel: `Runs through ${formatDate(timing.endDate, clock.date)}`,
      relativeLabel: null,
      markerLabel: null,
      startValue,
      countdownProgress: 0,
    };
  }

  const happening =
    startMinutes !== null &&
    startValue <= nowValue &&
    (timing.endDate !== timing.startDate ? !run : endValue > nowValue);
  if (happening) {
    return {
      state: "happening",
      exactLabel,
      relativeLabel: "Happening now",
      markerLabel: "Happening now",
      startValue,
      countdownProgress: 1,
    };
  }
  if (endValue <= nowValue && timing.endDate === clock.date) {
    return {
      state: "earlier",
      exactLabel,
      relativeLabel: "Ended today",
      markerLabel: null,
      startValue,
      countdownProgress: 0,
    };
  }

  const minutesUntilStart = startValue - nowValue;
  if (
    startMinutes !== null &&
    minutesUntilStart > 0 &&
    minutesUntilStart <= 120
  ) {
    const relativeLabel = relativeMinutes(minutesUntilStart);
    return {
      state: "soon",
      exactLabel,
      relativeLabel,
      markerLabel: `${formatTime(startMinutes)} · ${relativeLabel}`,
      startValue,
      countdownProgress: Math.min(1, 1 - minutesUntilStart / 120),
    };
  }

  const daysAway = dateDistance(timing.startDate, clock.date);
  const state: EventTemporalState =
    daysAway <= 0
      ? "later-today"
      : daysAway === 1
        ? "tomorrow"
        : daysAway <= 7
          ? "week"
          : "later";
  return {
    state,
    exactLabel,
    relativeLabel: null,
    markerLabel: null,
    startValue,
    countdownProgress: 0,
  };
}

export function matchesEventTimeScope(
  item: PublicMapTemporalItem,
  scope: EventTimeScope,
  now: Date,
): boolean {
  const presentation = eventTimePresentation(item, now);
  if (!presentation) {
    return true;
  }
  if (scope === "upcoming") {
    return presentation.state !== "earlier";
  }
  if (scope === "now") {
    return presentation.state === "happening";
  }
  const clock = buffaloLocalClock(now);
  const timing = item.eventTiming;
  if (!timing) {
    return false;
  }
  if (scope === "today") {
    return timing.startDate <= clock.date && timing.endDate >= clock.date;
  }
  const weekEnd = addLocalDays(clock.date, 7);
  return (
    presentation.state !== "earlier" &&
    timing.endDate >= clock.date &&
    timing.startDate <= weekEnd
  );
}

export function groupEventResults<TItem extends PublicMapTemporalItem>(
  items: readonly TItem[],
  now: Date,
  order: EventOrder = "soonest",
): EventResultGroup<TItem>[] {
  const grouped = new Map<
    EventTemporalState,
    Array<{ item: TItem; startValue: number }>
  >();
  for (const item of items) {
    const presentation = eventTimePresentation(item, now);
    if (!presentation) {
      continue;
    }
    const current = grouped.get(presentation.state) ?? [];
    current.push({ item, startValue: presentation.startValue });
    grouped.set(presentation.state, current);
  }
  return GROUP_DETAILS.flatMap(({ id, label, detail }) => {
    const members = grouped.get(id);
    if (!members?.length) {
      return [];
    }
    return [
      {
        id,
        label,
        detail,
        items: [...members]
          .sort(
            (left, right) =>
              (order === "builder-fit"
                ? (right.item.builderFit ?? -1) - (left.item.builderFit ?? -1)
                : 0) ||
              left.startValue - right.startValue ||
              left.item.title.localeCompare(right.item.title),
          )
          .map(({ item }) => item),
      },
    ];
  });
}
