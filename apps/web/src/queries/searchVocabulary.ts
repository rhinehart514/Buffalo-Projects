import { EmploymentTypeSchema, SECTORS, WORK_MODES } from "@/jobs/schema";

/** Search facets come from the published job contract, excluding unknowns. */
export const SEARCH_SECTORS = SECTORS.filter(
  (
    value,
  ): value is Exclude<
    (typeof SECTORS)[number],
    "unknown" | "multi_sector_board"
  > => value !== "unknown" && value !== "multi_sector_board",
);
export type SearchSector = (typeof SEARCH_SECTORS)[number];

export const SEARCH_WORK_MODES = WORK_MODES.filter(
  (value): value is Exclude<(typeof WORK_MODES)[number], "unknown"> =>
    value !== "unknown",
);
export type SearchWorkMode = (typeof SEARCH_WORK_MODES)[number];

export const SEARCH_EMPLOYMENT_TYPES = EmploymentTypeSchema.options.filter(
  (
    value,
  ): value is Exclude<
    (typeof EmploymentTypeSchema.options)[number],
    "unknown"
  > => value !== "unknown",
);
export type SearchEmploymentType = (typeof SEARCH_EMPLOYMENT_TYPES)[number];

/** Finding something published, or making something of their own. */
export const SEARCH_GOALS = ["find", "make"] as const;
export type SearchGoal = (typeof SEARCH_GOALS)[number];

/** The kinds of thing a search can return. */
export const SEARCH_LAYERS = ["job", "event", "place"] as const;
export type SearchLayer = (typeof SEARCH_LAYERS)[number];
