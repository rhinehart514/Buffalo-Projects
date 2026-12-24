import { QUIET_DAYS } from "@/projectRecord/measures";
import type { ProjectReadings } from "@/projectRecord/readings";

// What needs the person (12/16): the few projects whose own sources say
// something changed for the worse, said as a fact.
// Management by exception: a project going at its usual pace says nothing.
// Every line is computed from sourced readings by fixed rules; no advice.

/** Below this, a week is slower than usual (the pace cell turns amber). */
export const SLOW_PACE = 0.9;
/** From this many days without progress, a project is about to go quiet. */
export const NEARLY_QUIET = 7;
/** Quiet this long, a project has folded away and stops being news. */
const STALE_QUIET = QUIET_DAYS * 2;

export type NeedReading = Pick<
  ProjectReadings,
  "sinceEvidence" | "quiet" | "reports"
> & {
  readonly measures: Pick<ProjectReadings["measures"], "pace">;
};

export type Need =
  | { readonly kind: "slow"; readonly id: string; readonly pace: number }
  | { readonly kind: "nearly"; readonly id: string; readonly inDays: number }
  | { readonly kind: "quiet"; readonly id: string; readonly days: number };

/** A project's one need, or null when its sources say it is going as usual. */
export function needOf(id: string, r: NeedReading | undefined): Need | null {
  if (!r || !r.reports.progress || r.sinceEvidence === null) {
    return null;
  }
  const days = r.sinceEvidence;
  if (days >= QUIET_DAYS) {
    // Newly quiet is news; months quiet is the fold's to say.
    return days < STALE_QUIET ? { kind: "quiet", id, days } : null;
  }
  if (days >= NEARLY_QUIET) {
    return { kind: "nearly", id, inDays: QUIET_DAYS - days };
  }
  const pace = r.measures.pace.at(-1) ?? null;
  if (pace !== null && pace < SLOW_PACE) {
    return { kind: "slow", id, pace };
  }
  return null;
}

/** What a need says beside the project's name. A gap carries its own days. */
export function needWords(need: Need): string {
  switch (need.kind) {
    case "slow":
      return `Going at ${Math.round(need.pace * 100)}% of its usual pace this week`;
    case "nearly":
      return `Nothing new in ${QUIET_DAYS - need.inDays} days`;
    case "quiet":
      return `Nothing new in ${need.days} days`;
  }
}
