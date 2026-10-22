/** Where a student is in school. Kept dependency-free so client forms can import it. */
export const SCHOOL_YEARS = [
  "freshman",
  "sophomore",
  "junior",
  "senior",
  "grad-student",
  "recent-grad",
] as const;
export type SchoolYear = (typeof SCHOOL_YEARS)[number];
