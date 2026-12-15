"use client";

import { useNextNight } from "./useNextNight";

import { longDate, nightTime } from "@/incubator/night";

/**
 * "Next: tonight" or "Next: Tuesday, December 22", by the visitor's clock,
 * then a separator. Server output stays empty because a cached page cannot
 * know the visitor's current date.
 */
export function NextNightDate() {
  const night = useNextNight();
  if (!night) {
    return null;
  }
  return (
    <>
      Next:{" "}
      <time dateTime={nightTime(night.date)}>
        {night.phase === "ahead" ? longDate(night.date) : "tonight"}
      </time>{" "}
      ·{" "}
    </>
  );
}
