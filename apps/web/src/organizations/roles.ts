import type { OrganizationPublicProjectionV1 } from "./contracts";

export type OrganizationJob = OrganizationPublicProjectionV1["jobs"][number];

/** Postings with the same title at one organization, shown as one line. */
export interface RoleGroup {
  /** The title as the first posting wrote it. */
  readonly title: string;
  readonly jobs: readonly OrganizationJob[];
  /** Distinct place labels, in first-seen order. */
  readonly places: readonly string[];
  /** Postings first listed inside the "new" window. */
  readonly newCount: number;
}

const titleKey = (title: string) =>
  title.toLowerCase().replace(/\s+/gu, " ").trim();

/**
 * Collapses repeats (Kaleida lists "Certified Nursing Assistant" many times)
 * into counted groups, largest first, then A to Z. Every posting stays in a
 * group, so nothing is dropped; the page decides how many groups to open.
 */
export function groupRoles(
  jobs: readonly OrganizationJob[],
  isNew: (job: OrganizationJob) => boolean = () => false,
): readonly RoleGroup[] {
  const groups = new Map<string, OrganizationJob[]>();
  for (const job of jobs) {
    const key = titleKey(job.title);
    const known = groups.get(key);
    if (known) {
      known.push(job);
    } else {
      groups.set(key, [job]);
    }
  }
  return [...groups.values()]
    .map(
      (members): RoleGroup => ({
        title: members[0]!.title,
        jobs: members,
        places: [...new Set(members.map((job) => job.locationLabel))],
        newCount: members.filter(isNew).length,
      }),
    )
    .sort(
      (left, right) =>
        right.jobs.length - left.jobs.length ||
        left.title.localeCompare(right.title),
    );
}
