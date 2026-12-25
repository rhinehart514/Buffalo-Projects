import type { OrganizationChanges } from "./changes";
import { organizationRecordMatcher } from "./changes";
import { baseRole, type OpenRole, type OpenRolesRead } from "./openRolesRead";
import { jobRecordId } from "./projections";

import type { JobHistory } from "@/jobs/history/jobHistory";
import { openPostingAges, type OpenPostingAge } from "@/jobs/history/reposts";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { employerStatedPay } from "@/jobs/trust";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import {
  answerLine,
  type PublishedAnswer,
} from "@/organizationRecord/employerAnswer";
import { ORGANIZATION_SOURCE_PREFIX } from "@/publicData/jobIds";
import { DAY_MS } from "@/time/duration";

/**
 * What the Organization page tells a job seeker about one employer's open
 * roles: how long each has been up, how many times its title came back, the
 * pay when the employer posted it, and the employer's own dated word on it.
 * Everything here is read from the job history and the posting itself; nothing
 * is estimated.
 */

export type OpenRoleJob = Pick<
  PublishedJob,
  | "id"
  | "externalId"
  | "applicationUrl"
  | "url"
  | "compensation"
  | "facts"
  | "postedAt"
>;

/**
 * Days up (counting back from `asOf`, in whole days) on which no read ran. A
 * posting's age is counted from the read that first listed it, so a day with
 * no read cannot hold a posting; an empty column there says nothing about the
 * employer.
 */
export function unreadDays(
  snapshots: readonly string[],
  asOf: string,
): number[] {
  if (snapshots.length === 0) {
    return [];
  }
  const end = Date.parse(asOf);
  const start = Date.parse(snapshots[0]!);
  const read = new Set(
    snapshots.map((at) => Math.floor((end - Date.parse(at)) / DAY_MS)),
  );
  const missing: number[] = [];
  for (let day = 0; day <= Math.floor((end - start) / DAY_MS); day += 1) {
    if (!read.has(day)) {
      missing.push(day);
    }
  }
  return missing;
}

/**
 * The open roles the Organization page lists, with ages from `history`. With
 * no history (a draft preview, or a history that failed to load) every role
 * still lists, without an age.
 */
export function organizationOpenRoles(
  projection: {
    readonly organization: {
      readonly id: string;
      readonly slug: string;
      readonly displayName: string;
    };
    readonly jobs: OrganizationPublicProjectionV1["jobs"];
  },
  context: {
    readonly history: JobHistory | null;
    readonly changes: OrganizationChanges | null;
    readonly jobs: readonly OpenRoleJob[];
    /** Fresh role answers, by record id (`roleAnswers.publicRoleAnswers`). */
    readonly answers: ReadonlyMap<string, PublishedAnswer>;
  },
): OpenRolesRead {
  const { organization } = projection;
  const own: ReadonlyMap<string, OpenPostingAge> = context.history
    ? new Map(
        openPostingAges(
          context.history,
          organizationRecordMatcher(organization.id),
        ).postings.map((posting) => [posting.key, posting]),
      )
    : new Map();
  const wanted = new Set(projection.jobs.map((job) => job.recordId));
  const postingById = new Map(
    context.jobs
      .filter((job) => wanted.has(jobRecordId(job)))
      .map((job) => [jobRecordId(job), job]),
  );

  const asOf = context.history?.updatedAt ?? null;
  // A job posted here was never read from a source, so its age is its own date.
  const postedDays = (sourceId: string, postedAt?: string | null) =>
    asOf && postedAt && sourceId.startsWith(ORGANIZATION_SOURCE_PREFIX)
      ? Math.max(
          0,
          Math.floor((Date.parse(asOf) - Date.parse(postedAt)) / DAY_MS),
        )
      : null;

  const roles = projection.jobs.map((job): OpenRole => {
    const age = own.get(job.recordId);
    const base = baseRole(job);
    const posting = postingById.get(job.recordId);
    const answer = context.answers.get(job.recordId);
    return {
      ...base,
      days: age?.days ?? postedDays(job.sourceId, posting?.postedAt),
      floor: age?.ageIsFloor ?? false,
      returns: age?.returns ?? 0,
      pay: posting ? employerStatedPay(posting) : null,
      postedAt: posting?.postedAt ?? null,
      applyHref: outboundPathForDetail(job.href),
      said: answer
        ? answerLine(organization.displayName, answer.answer, answer.at)
        : null,
    };
  });

  return {
    organizationName: organization.displayName,
    organizationSlug: organization.slug,
    asOf,
    historyStart: context.history?.snapshots[0] ?? null,
    closedMedian: context.changes?.daysListed
      ? {
          days: context.changes.daysListed.days,
          postings: context.changes.daysListed.postings,
        }
      : null,
    unreadDays:
      context.history && asOf
        ? unreadDays(context.history.snapshots, asOf)
        : [],
    roles,
  };
}
