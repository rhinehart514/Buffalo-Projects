"use client";

import { useEffect, useState } from "react";

import type { EventWeek, WeekCard } from "./week";

import { localWallMinutes, todayIso } from "@/time/buffaloDate";

// Client code reads the clock from here, never from ./week: week.ts builds
// from the events corpus, and one value import from it shipped every event
// record to the browser.

/**
 * The reader's Buffalo clock, ticking each minute. Null until mounted, so a
 * cached page renders as built and then moves to the reader's own day.
 */
export function useBuffaloClock(): BuffaloClock | null {
  const [now, setNow] = useState<BuffaloClock | null>(null);
  useEffect(() => {
    const tick = () => setNow(readBuffaloClock());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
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
