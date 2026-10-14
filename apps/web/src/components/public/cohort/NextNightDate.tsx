"use client";

import { useNextNight } from "./useNextNight";

import { longDate, nightTime } from "@/incubator/night";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

/**
 * " Next one: Tuesday, October 20." by the visitor's clock, so cohort copy
 * never names a night that has passed. Renders nothing on the server, where
 * cached pages can't know today's date.
 */
export function NextNightDate({ prefix = "Next one:" }: { prefix?: string }) {
  const night = useNextNight();
  if (!night) {
    return null;
  }
  const label =
    night.phase === "ahead"
      ? longDate(night.date)
      : `tonight, ${WEEKLY_COHORT_NIGHT.hours}`;
  return (
    <>
      {" "}
      {prefix} <time dateTime={nightTime(night.date)}>{label}</time>.
    </>
  );
}
