export const COHORT = {
  name: "Spring 2026",
  number: 1,
  startDate: new Date("2026-04-07"),
  label: "Spring 2026 · Cohort 1",
  status: "pre-launch" as "pre-launch" | "active" | "completed",
} as const;

/** Human-friendly start date, e.g. "April 7" */
export const COHORT_START_LABEL = COHORT.startDate.toLocaleDateString("en-US", {
  month: "long",
  day: "numeric",
});

/** Short date label, e.g. "Apr 7" */
export const COHORT_START_SHORT = COHORT.startDate.toLocaleDateString("en-US", {
  month: "short",
  day: "numeric",
});
