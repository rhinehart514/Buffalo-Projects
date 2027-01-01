import { roleTitleKey } from "./roles";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { shortDay } from "@/organizationRecord/employerAnswer";

/**
 * What the Organization page tells a job seeker about one employer's open
 * roles. Client-safe: the page's view renders these on the server and in a
 * draft preview.
 */

export interface OpenRole {
  /** The record id the Organization projection uses for this opening. */
  readonly id: string;
  /** `roleTitleKey` of the title; an employer's answer is kept under it. */
  readonly key: string;
  readonly title: string;
  /** The opening's own page. */
  readonly href: string;
  /** The page's slug, which is how a person's ask about it is pooled. */
  readonly jobId: string;
  readonly place: string;
  /** Whole days since the current listing began; null when the history does not hold it. */
  readonly days: number | null;
  /** Already up when its source was first read, so `days` is a floor. */
  readonly floor: boolean;
  /** Times this posting came back after closing. */
  readonly returns: number;
  /** Pay as the employer posted it; null when it did not. */
  readonly pay: string | null;
  /** The day the posting says it went up, as /jobs rows show it; null when it does not say. */
  readonly postedAt: string | null;
  /** Where applying goes (counted), or null. */
  readonly applyHref: string | null;
  /** "Moog said Nov 10: still hiring." while the employer's answer is fresh. */
  readonly said: string | null;
}

export interface OpenRolesRead {
  readonly organizationName: string;
  readonly organizationSlug: string;
  /** The newest read of the source; null when there is no history. */
  readonly asOf: string | null;
  /** The first read of any source; the start of what we know. */
  readonly historyStart: string | null;
  /** Median days this employer's closed postings stayed up. */
  readonly closedMedian: {
    readonly days: number;
    readonly postings: number;
  } | null;
  readonly roles: readonly OpenRole[];
}

/** The parts of a role every page can know from the projection alone. */
export function baseRole(
  job: OrganizationPublicProjectionV1["jobs"][number],
): Pick<OpenRole, "id" | "key" | "title" | "href" | "jobId" | "place"> {
  return {
    id: job.recordId,
    key: roleTitleKey(job.title),
    title: job.title,
    href: job.href,
    jobId: decodeURIComponent(job.href.split("/").at(-1) ?? ""),
    place: job.locationLabel,
  };
}

/** The roles with no ages, pay or answers: a draft preview, or a history that did not load. */
export function undatedOpenRoles(projection: {
  readonly organization: {
    readonly slug: string;
    readonly displayName: string;
  };
  readonly jobs: OrganizationPublicProjectionV1["jobs"];
}): OpenRolesRead {
  return {
    organizationName: projection.organization.displayName,
    organizationSlug: projection.organization.slug,
    asOf: null,
    historyStart: null,
    closedMedian: null,
    roles: projection.jobs.map((job) => ({
      ...baseRole(job),
      days: null,
      floor: false,
      returns: 0,
      pay: null,
      postedAt: null,
      applyHref: null,
      said: null,
    })),
  };
}

/**
 * The sentence that leads the section, in the numbers we have: how many
 * roles, and how many were already up when reading began. What went up this
 * week is the page's one "new this week" figure beside the name, so it isn't
 * counted again here. Pay is said once, in the page's first lines. Clauses we
 * cannot support are left out.
 */
export function rolesSentence(read: OpenRolesRead): string {
  const { roles } = read;
  const noun = (count: number) => (count === 1 ? "role" : "roles");
  const floor = roles.filter((role) => role.floor).length;
  const head = `${roles.length.toLocaleString("en-US")} open ${noun(roles.length)}`;
  return floor > 0 && read.historyStart
    ? `${head}: ${floor} up since before ${shortDay(read.historyStart)}.`
    : `${head}.`;
}

/** The age as the sheet states it: "Up 12 days", "Up since before Aug 10". */
export function daysUpLabel(
  role: OpenRole,
  historyStart: string | null,
): string | null {
  if (role.days === null) {
    return null;
  }
  if (role.floor) {
    return historyStart
      ? `Up since before ${shortDay(historyStart)}`
      : `Up ${role.days}+ days`;
  }
  if (role.days < 1) {
    return "Up today";
  }
  return role.days === 1 ? "Up 1 day" : `Up ${role.days} days`;
}
