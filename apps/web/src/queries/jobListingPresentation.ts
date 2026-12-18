/**
 * How job lists present openings to a reader: identical requisitions fold
 * into one entry, and missing pay is said plainly. Shared by the Map and the
 * collection pages, which render query projections.
 */

/**
 * Shown wherever the listing we read carries no pay. It says nothing about
 * the employer: a board can drop pay the employer posted on its own site.
 * Never replaced by an estimate.
 */
export const PAY_NOT_POSTED = "No pay in this listing";

/**
 * True for pay shown in the employer's own words because it is not a rate
 * ("$4,500 per 3 credit hour course"); renderers show it as written.
 */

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

/** Members sharing a key, in the list's order (a group sits where its first member was). */
function groupBy<T extends RequisitionFields>(
  jobs: readonly T[],
  keyOf: (job: T) => string,
): RequisitionGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const job of jobs) {
    const key = keyOf(job);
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

/**
 * A title without the store it names: chains post one requisition per store
 * ("Store Associate #18 Orchard Park", "Cake Decorator Store #24"), and a
 * reader looking for the role sees the same job. Titles without a store
 * number are returned as published.
 */
export function roleTitle(title: string): string {
  return title.replace(/[\s,–-]*(?:store\s*)?#\s*\d+.*$/iu, "").trim() || title;
}

/** Same employer and role as a reader sees them, at whichever store. */
export function roleKeyOf(employer: string | null, title: string): string {
  return [employer, roleTitle(title)].map(normalizeText).join("|");
}

function roleKey(job: RequisitionFields): string {
  return roleKeyOf(job.employer, job.title);
}

/**
 * One employer's same role posted at several places (a chain's "Store
 * Associate" at each store) as one entry, keeping the list's order. The
 * group's title is the role without a store.
 */
export function groupRoles<T extends RequisitionFields>(
  jobs: readonly T[],
): RequisitionGroup<T>[] {
  return groupBy(jobs, roleKey).map((group) => ({
    ...group,
    title: roleTitle(group.title),
  }));
}

/**
 * At most `run` groups in a row from one employer, keeping the list's order
 * otherwise: when the next group would make one employer's run too long, the
 * first group from another employer moves up ahead of it. A hospital posting
 * fourteen roles on one day no longer fills the first screen, and a list of
 * one employer's jobs stays as it was.
 */
export function spreadEmployers<T extends RequisitionFields>(
  groups: readonly RequisitionGroup<T>[],
  run = 2,
): RequisitionGroup<T>[] {
  const employerOf = (group: RequisitionGroup<T>) =>
    normalizeText(group.jobs[0]!.employer);
  const queue = [...groups];
  const spread: RequisitionGroup<T>[] = [];
  let last = "";
  let length = 0;
  while (queue.length) {
    let index = 0;
    if (length >= run) {
      index = queue.findIndex((group) => employerOf(group) !== last);
      if (index < 0) {
        return [...spread, ...queue];
      }
    }
    const [next] = queue.splice(index, 1);
    const employer = employerOf(next!);
    length = employer === last ? length + 1 : 1;
    last = employer;
    spread.push(next!);
  }
  return spread;
}

/**
 * How many places a group names: each store or location once. A source that
 * adds the country ("Buffalo, NY, US") names the same place as one that
 * leaves it off.
 */
export function placeCount(jobs: readonly RequisitionFields[]): number {
  return new Set(
    jobs.map(
      (job) =>
        `${normalizeText(job.title)}|${normalizeText(job.location).replace(/ (?:us|usa|united states)$/u, "")}`,
    ),
  ).size;
}

/**
 * Collapse requisitions a viewer cannot tell apart into one entry, keeping
 * the list's order (a group sits where its first member was).
 */
export function groupRequisitions<T extends RequisitionFields>(
  jobs: readonly T[],
): RequisitionGroup<T>[] {
  return groupBy(jobs, requisitionKey);
}
