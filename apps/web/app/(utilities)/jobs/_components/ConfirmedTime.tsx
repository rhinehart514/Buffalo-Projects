"use client";

import { useEffect, useState } from "react";

import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

const TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

const DATE = {
  long: new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    month: "long",
    day: "numeric",
  }),
  short: new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    month: "short",
    day: "numeric",
  }),
};

/**
 * "7:17 AM today", "yesterday", "on October 14". Without `now` (the server
 * render and first paint) the day is always a date: a statically rendered page
 * can be read days later, so only the reader's own clock may say "today".
 * `bare` drops the "on" for a cell under a column heading ("Oct 14").
 */
export function confirmedLabel(
  at: string,
  now: Date | null,
  precision: "time" | "day",
  month: "long" | "short" = "long",
  bare = false,
): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const day = todayIso(date);
  const relative =
    now === null
      ? null
      : day === todayIso(now)
        ? "today"
        : day === todayIso(new Date(now.getTime() - DAY_MS))
          ? "yesterday"
          : null;
  const dayLabel =
    relative ?? `${bare ? "" : "on "}${DATE[month].format(date)}`;
  return precision === "time" ? `${TIME.format(date)} ${dayLabel}` : dayLabel;
}

export function ConfirmedTime({
  at,
  precision,
  month = "long",
  bare = false,
}: {
  at: string;
  precision: "time" | "day";
  month?: "long" | "short";
  /** No "on" before the date, for a grid cell under its column heading. */
  bare?: boolean;
}) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  return (
    <time dateTime={at}>{confirmedLabel(at, now, precision, month, bare)}</time>
  );
}
