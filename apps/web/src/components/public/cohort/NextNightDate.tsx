"use client";

import { useNextNight } from "./useNextNight";

import { longDate, nightTime } from "@/incubator/night";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

/**
 * The next night by the visitor's clock. Server output stays empty because
 * a cached page cannot know the visitor's current date.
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
