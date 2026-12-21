import {
  adjustmentAnswer,
  type OrganizationAdjustment,
} from "./adjustmentContracts";
import { ANSWER_FRESH_DAYS } from "./employerAnswer";
import type { OrganizationOffering } from "./offeringContracts";
import type { PostedJobStanding } from "./postedJobStanding";
import { publishedOffering } from "./publishedOfferings";

import { ORGANIZATION_SOURCE_PREFIX } from "@/jobs/jobSlugs";
import { stableJobId } from "@/jobs/normalize";

/**
 * Whether a job an Organization posted here is still open. Nothing stores the
 * answer to that: it follows from when the job was last confirmed (published,
 * or answered for by its team), when we last asked, and what they said. So a
 * job nobody answers for comes down on its day with no write to miss, and one
 * answer puts it back.
 */

const DAY_MS = 86_400_000;

/** With no answer for this long after we ask, a posted job comes down. */
export const DOWN_AFTER_DAYS = 7;

export interface PostedJob {
  /** The record id an answer about it is kept under, as for any listed role. */
  readonly recordId: string;
  readonly offering: OrganizationOffering;
  readonly standing: PostedJobStanding;
}

/** The id the jobs index gives a posted job. */
export function postedJobRecordId(
  organizationId: string,
  offeringId: string,
): string {
  return (
    stableJobId(`${ORGANIZATION_SOURCE_PREFIX}${organizationId}`, offeringId) ??
    offeringId
  );
}

function standingOf(
  offering: OrganizationOffering,
  answer: ReturnType<typeof adjustmentAnswer>,
  nowMs: number,
): PostedJobStanding {
  const published = offering.publishedAt ?? offering.updatedAt;
  // Publishing it again is the newest thing the team said about it.
  const said =
    answer && Date.parse(answer.at) >= Date.parse(published) ? answer : null;
  if (said?.answer === "filled") {
    return { state: "filled", at: said.at };
  }
  const confirmedAt = said?.at ?? published;
  const asked = offering.askedAt;
  if (!asked || Date.parse(asked) <= Date.parse(confirmedAt)) {
    return { state: "live", confirmedAt };
  }
  const at = new Date(
    Date.parse(asked) + DOWN_AFTER_DAYS * DAY_MS,
  ).toISOString();
  return Date.parse(at) <= nowMs
    ? { state: "down", at }
    : { state: "asked", confirmedAt, downAt: at };
}

/** An Organization's published jobs and where each stands. */
export function postedJobs(
  organizationId: string,
  offerings: readonly OrganizationOffering[],
  adjustments: readonly OrganizationAdjustment[],
  nowMs: number,
): PostedJob[] {
  const answers = new Map(
    adjustments
      .filter((adjustment) => adjustment.recordType === "jobs.opening")
      .map((adjustment) => [adjustment.recordId, adjustmentAnswer(adjustment)]),
  );
  return offerings.flatMap((stored) => {
    const offering = publishedOffering(stored);
    if (offering?.kind !== "job") {
      return [];
    }
    const recordId = postedJobRecordId(organizationId, offering.id);
    return [
      {
        recordId,
        offering,
        standing: standingOf(offering, answers.get(recordId) ?? null, nowMs),
      },
    ];
  });
}

export const isListed = ({ standing }: Pick<PostedJob, "standing">): boolean =>
  standing.state === "live" || standing.state === "asked";

/** Last confirmed long enough ago that its employer should be asked again. */
export function isDue(
  { standing }: Pick<PostedJob, "standing">,
  nowMs: number,
): boolean {
  return (
    standing.state === "live" &&
    nowMs - Date.parse(standing.confirmedAt) >= ANSWER_FRESH_DAYS * DAY_MS
  );
}
