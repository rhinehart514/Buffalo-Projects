import type { JobPay } from "@buffalo/schema";
import type { z } from "zod";

import {
  annualMinimumPay,
  builderFit,
  factWorkMode,
  jobDeadline,
  jobDegree,
  jobOccupation,
  jobSeniority,
  jobWorkMode,
  skillTags,
} from "./facts";
import { jobOrganizationId } from "./jobOrganizations";
import { isAlwaysHiring, type JobSourceConfirmation } from "./listingTrust";
import type { PublicJobAttributesSchema } from "./publicJobSchema";
import {
  applicationUrl,
  collectionSlug,
  employerName,
  jobPath,
  publicCityName,
  publicLocationName,
  sectorCollectionPath,
} from "./publicPresentation";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJob,
  type PublishedJobsSnapshot,
} from "./publishedSnapshot";
import {
  isPublicJobActive,
  readPublicJobs,
  type PublicJobsEvidenceStatus,
} from "./read";
import type { JobOrganizationRecord } from "./schema";
import {
  employerPostedPayRange,
  employerStatedPay,
  jobSourceConfirmation,
} from "./trust";

import { locationJobsPath, employerJobsPath } from "@/lib/pagePaths";

export type PublicOpeningAttributes = Omit<
  z.infer<typeof PublicJobAttributesSchema>,
  "builderFit"
>;

export interface PublishedOpeningRead {
  readonly id: string;
  readonly title: string;
  readonly description?: string | null;
  readonly employer: string;
  readonly organizationId: string;
  readonly location: string | null;
  readonly city: string | null;
  readonly pay: string | null;
  readonly deadline: string | null;
  readonly applicationUrl: string | null;
  readonly sourceId: string;
  readonly sourceUrl: string | null;
  readonly sourceName: string;
  readonly checkedAt: string;
  readonly detailPath: string;
  readonly employerPath: string;
  readonly locationPath: string | null;
  readonly sectorPath: string;
  readonly openingKind?: string;
  /** @deprecated Compatibility with the normalized storage record. */
  readonly opportunityKind?: string;
  readonly sector?: string;
  readonly workMode?: string;
  readonly employmentType?: string;
  readonly annualMinimumPay?: number | null;
  /** Work mode, degree, and seniority with where each came from. */
  readonly attributes?: PublicOpeningAttributes;
  readonly skills?: readonly string[];
  /** Accepted Jev builder fit from 0 to 1, or null when unknown. */
  readonly builderFit?: number | null;
  /** The employer's own posted date, or null when the source has none. */
  readonly postedAt?: string | null;
  /** True when the posted date is more than 180 days before the snapshot. */
  readonly alwaysHiring?: boolean;
  /** What the snapshot's source run proves about the job still being listed. */
  readonly sourceConfirmation?: JobSourceConfirmation;
  /** Jev's O*NET-SOC pick; shown only with `ONET_ATTRIBUTION`. */
  readonly occupation?: PublishedOccupationRead | null;
  /** `pay` as comparable amounts; null when it is not a posted rate. */
  readonly postedPay?: JobPay | null;
  /** What the employer itself said on Buffalo Projects, when it said something. */
  readonly organizationRecord?: JobOrganizationRecord | null;
}

export interface PublishedOccupationRead {
  /** O*NET-SOC 2019 code, e.g. "29-1141.00". */
  readonly code: string;
  /** The 2018 SOC detailed occupation, e.g. "29-1141". */
  readonly socCode: string;
  readonly title: string;
}

function occupationRead(
  job: Parameters<typeof jobOccupation>[0],
): PublishedOccupationRead | null {
  const occupation = jobOccupation(job);
  return occupation
    ? {
        code: occupation.code,
        socCode: occupation.socCode,
        title: occupation.title,
      }
    : null;
}

interface PublishedJobsRead {
  readonly jobs: PublishedOpeningRead[];
  readonly evidence: PublicJobsEvidenceStatus;
}

/**
 * The openings as the site shows them.
 * Every caller passes the snapshot; the default only serves scripts/build-job-redirects.ts,
 * which isn't typechecked and still calls without one.
 */
export const readPublishedJobs: (
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
) => PublishedJobsRead = (now, snapshot = PUBLISHED_JOBS_SNAPSHOT) => {
  const publicJobs = readPublicJobs(now, snapshot);
  const jobs = publicJobs.jobs.map((job) => publishedOpening(job, snapshot));
  return { jobs, evidence: publicJobs.evidence };
};

export function readPublishedJob(
  id: string,
  now: Date | string,
  snapshot: PublishedJobsSnapshot,
): PublishedOpeningRead | null {
  const job = snapshot.jobs.find(
    (candidate) =>
      (candidate.id ?? `${candidate.sourceId}:${candidate.title}`) === id &&
      isPublicJobActive(candidate, now),
  );
  return job ? publishedOpening(job, snapshot) : null;
}

function publishedOpening(
  job: PublishedJob,
  snapshot: PublishedJobsSnapshot,
): PublishedOpeningRead {
  const employer = employerName(job);
  const city = publicCityName(job);
  return {
    id: job.id ?? `${job.sourceId}:${job.title}`,
    title: job.title ?? "Untitled opening",
    description: job.description,
    employer,
    organizationId:
      job.organizationRecord?.organizationId ?? jobOrganizationId(employer),
    location: publicLocationName(job),
    city,
    pay: employerStatedPay(job),
    deadline: jobDeadline(job),
    applicationUrl: applicationUrl(job),
    sourceId: job.sourceId,
    sourceUrl: job.source.sourceUrl,
    sourceName: job.source.organization ?? employer,
    checkedAt: job.checkedAt,
    detailPath: jobPath(job),
    employerPath: employerJobsPath(collectionSlug(employer)),
    locationPath: city ? locationJobsPath(collectionSlug(city)) : null,
    sectorPath: sectorCollectionPath(job.sector),
    openingKind: job.opportunityKind,
    opportunityKind: job.opportunityKind,
    sector: job.sector,
    workMode: factWorkMode(job),
    employmentType: job.employmentType,
    annualMinimumPay: annualMinimumPay(job),
    attributes: {
      workMode: jobWorkMode(job),
      degree: jobDegree(job),
      seniority: jobSeniority(job),
    },
    skills: skillTags(job),
    builderFit: builderFit(job),
    postedAt: job.postedAt,
    alwaysHiring: isAlwaysHiring(job.postedAt, snapshot.generatedAt),
    sourceConfirmation: jobSourceConfirmation(job, snapshot),
    occupation: occupationRead(job),
    postedPay: employerPostedPayRange(job),
    organizationRecord: job.organizationRecord ?? null,
  };
}
