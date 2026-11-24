import type { ProjectAsk } from "./contracts";

import { calendarDay } from "@/time/buffaloDate";

/** Not resolved and not past its day. */
export function askIsRunning(
  ask: Pick<ProjectAsk, "lifecycle" | "expiresOn">,
  now: Date,
): boolean {
  return ask.lifecycle === "open" && ask.expiresOn >= calendarDay(now);
}

/** Still counts toward the cap: running and not withdrawn. */
export function askIsLive(
  ask: Pick<ProjectAsk, "publication" | "lifecycle" | "expiresOn">,
  now: Date,
): boolean {
  return ask.publication !== "withdrawn" && askIsRunning(ask, now);
}

/**
 * A Project is open to others while it has an approved ask that is still
 * running. Nothing is stored for it: it is read off the asks every time.
 */
export function projectIsOpen(
  asks: readonly Pick<
    ProjectAsk,
    "publication" | "approvedAt" | "lifecycle" | "expiresOn"
  >[],
  now: Date,
): boolean {
  return asks.some(
    (ask) =>
      ask.publication === "published" &&
      ask.approvedAt !== null &&
      askIsRunning(ask, now),
  );
}
