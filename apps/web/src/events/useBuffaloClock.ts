"use client";

import { useMemo } from "react";

import { useMinuteClock } from "@/lib/useMinuteClock";
import { localWallMinutes, todayIso } from "@/time/buffaloDate";

/**
 * The reader's Buffalo clock, turning over on each minute boundary and when
 * the tab comes back. Null until mounted, so a cached page renders as built
 * and then moves to the reader's own day.
 */
export function useBuffaloClock(): BuffaloClock | null {
  const now = useMinuteClock();
  return useMemo(
    () => (now === null ? null : readBuffaloClock(new Date(now))),
    [now],
  );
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
