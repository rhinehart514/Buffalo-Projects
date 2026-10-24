import "server-only";

import { cache } from "react";

import { TITLE_LIMIT } from "@/lib/searchSnippet";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { listJobRoles, type JobRoleSummary } from "@/queries/jobRoles";
import { formatBuffaloDate } from "@/time/buffaloDate";

// Share one role list between metadata and rendering within a request.
export const getJobRoles = cache(() => {
  const projection = getBuffaloNowProjection();
  const checks = projection.data.jobs.map((job) => job.checkedAt).sort();
  return {
    roles: listJobRoles(projection),
    /** The newest source check behind the figures. */
    checkedAt: checks.at(-1) ?? projection.generatedAt,
  };
});

/**
 * "Registered Nurse Jobs in Buffalo, NY: 44 openings", shortened until it
 * fits a search result: the count goes first, then the state.
 */
export function roleTitle(role: Pick<JobRoleSummary, "name" | "openings">) {
  const count = `${role.openings} opening${role.openings === 1 ? "" : "s"}`;
  const candidates = [
    `${role.name} Jobs in Buffalo, NY: ${count}`,
    `${role.name} Jobs in Buffalo, NY`,
    `${role.name} Jobs in Buffalo`,
    `${role.name} Jobs`,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    candidates.at(-1)!
  );
}

export const PAY_CSV_PATH = "/jobs/pay/pay-by-role.csv";

/** "October 2026", in Buffalo time. */
export function monthLabel(value: string): string {
  return formatBuffaloDate(value, { day: undefined });
}
