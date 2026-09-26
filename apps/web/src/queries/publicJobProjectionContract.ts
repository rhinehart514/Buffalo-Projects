import type { z } from "zod";

import type { PublicJobAttributesSchema } from "@/jobs/publicJobSchema";
import { EmploymentTypeSchema, SECTORS, WORK_MODES } from "@/jobs/schema";

/** Published job attributes available to public query projections. */
export type PublicOpeningAttributes = Omit<
  z.infer<typeof PublicJobAttributesSchema>,
  "builderFit"
>;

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
