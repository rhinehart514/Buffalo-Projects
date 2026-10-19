/**
 * How job lists present openings to a reader: identical requisitions fold
 * into one entry, and missing pay is said plainly. Shared by the Map and the
 * collection pages, which render query projections.
 */

/** Shown wherever the employer published no pay. Never replaced by an estimate. */
export const PAY_NOT_POSTED = "Pay not posted by employer";

/**
 * True for pay shown in the employer's own words because it is not a rate
 * ("$4,500 per 3 credit hour course"); renderers show it as written.
 */
export { isEmployerWording } from "@/jobs/listingTrust";

interface RequisitionFields {
  readonly employer: string;
  readonly title: string;
  readonly location: string | null;
}

export interface RequisitionGroup<T extends RequisitionFields> {
  readonly key: string;
  /** The first requisition's title, as published. */
  readonly title: string;
  readonly jobs: readonly T[];
}

function normalizeText(value: string | null): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Same employer, title, and location as a reader sees them. */
function requisitionKey(job: RequisitionFields): string {
  return [job.employer, job.title, job.location].map(normalizeText).join("|");
}

/**
 * Collapse requisitions a viewer cannot tell apart into one entry, keeping
 * the list's order (a group sits where its first member was).
 */
export function groupRequisitions<T extends RequisitionFields>(
  jobs: readonly T[],
): RequisitionGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const job of jobs) {
    const key = requisitionKey(job);
    const existing = groups.get(key);
    if (existing) {
      existing.push(job);
    } else {
      groups.set(key, [job]);
    }
  }
  return [...groups.entries()].map(([key, members]) => ({
    key,
    title: members[0]!.title,
    jobs: members,
  }));
}
