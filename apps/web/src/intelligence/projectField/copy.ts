import type {
  MoveEffort,
  MoveImpact,
  MoveTiming,
  ProjectFieldCapability,
  ProjectFieldFit,
} from "@/intelligence/projectField/compiler";

/**
 * The reviewed words shown for each Project Field decision. Jev chooses a
 * value; these strings are the only prose a person sees, so nothing on the
 * page was written by a model. Moves stay inside the action boundary: they
 * name something to inspect or watch, never to apply, contact, or register.
 */
export const FIT_COPY = {
  direct: "Directly serves the work you described.",
  supporting: "Supports the work you described without being the work itself.",
  conditional:
    "Could help, depending on details this record does not state. Check the source before relying on it.",
} as const satisfies Record<ProjectFieldFit, string>;

export const IMPACT_COPY = {
  high: "Could move the work forward substantially.",
  medium: "Could move the work forward somewhat.",
  low: "Likely a small step for the work.",
} as const satisfies Record<MoveImpact, string>;

export const EFFORT_COPY = {
  low: "Little effort to look into.",
  medium: "Some effort to look into.",
  high: "Real effort to look into.",
} as const satisfies Record<MoveEffort, string>;

export const TIMING_COPY = {
  now: "Time-sensitive: worth a look now.",
  soon: "Worth a look in the coming weeks.",
  watch: "Nothing time-sensitive yet; worth watching.",
} as const satisfies Record<MoveTiming, string>;

export const CHANGE_COPY =
  "This record changed since it was last observed, which may affect the work.";

export const MOVE_TITLE_COPY = {
  inspect: "Inspect the published record",
  "open-source": "Open the source",
  watch: "Watch for changes",
  prepare: "Prepare a draft for your review",
} as const satisfies Record<ProjectFieldCapability["kind"], string>;
