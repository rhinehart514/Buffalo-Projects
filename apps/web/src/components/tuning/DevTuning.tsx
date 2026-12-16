"use client";

import dynamic from "next/dynamic";

/**
 * Mounts the tuning pane in development only. NODE_ENV is a constant in a
 * build, so a production bundle drops this branch and never references the
 * pane's chunk.
 */
const TuningPane =
  process.env.NODE_ENV === "development"
    ? dynamic(
        () => import("./TuningPane").then((module) => module.TuningPane),
        { ssr: false },
      )
    : null;

export function DevTuning() {
  return TuningPane ? <TuningPane /> : null;
}
