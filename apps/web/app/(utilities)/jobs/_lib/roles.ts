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
 * fits a search result: the count goes first, then the state, then "Jobs".
 */
export function roleTitle(role: Pick<JobRoleSummary, "name" | "openings">) {
  const count = `${role.openings} opening${role.openings === 1 ? "" : "s"}`;
  const candidates = [
    `${role.name} Jobs in Buffalo, NY: ${count}`,
    `${role.name} Jobs in Buffalo, NY`,
    `${role.name} Jobs in Buffalo`,
    `${role.name} Jobs`,
    role.name,
  ];
  return (
    candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ??
    shortenToWord(role.name, TITLE_LIMIT)
  );
}

/** Cuts at the last whole word that fits, with an ellipsis. */
function shortenToWord(text: string, limit: number): string {
  let kept = "";
  for (const word of text.split(" ")) {
    const next = kept ? `${kept} ${word}` : word;
    if (next.length + 1 > limit) {
      break;
    }
    kept = next;
  }
  const trimmed = (kept || text.slice(0, limit - 1))
    .replace(/(?:\s+(?:and|or|of|the|for|in|to))+$/iu, "")
    .replace(/[,;:]$/u, "");
  return `${trimmed}…`;
}

export const PAY_CSV_PATH = "/jobs/pay/pay-by-role.csv";

/** "October 2026", in Buffalo time. */
export function monthLabel(value: string): string {
  return formatBuffaloDate(value, { day: undefined });
}
