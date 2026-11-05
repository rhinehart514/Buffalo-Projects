import type { JobPay } from "@buffalo/schema";

import {
  parseLocalEventTiming,
  type LocalEventTiming,
} from "@/events/eventTiming";
import {
  getPublicEvents,
  eventPath,
  eventSeriesKey,
  eventUpcomingDate,
} from "@/events/publicIndex";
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
} from "@/jobs/facts";
import {
  isAlwaysHiring,
  type JobSourceConfirmation,
} from "@/jobs/listingTrust";
import { applicationUrl, collectionSlug, employerName, jobPath, publicCityName, publicLocationName } from "@/jobs/publicIndex";
import { readPublicJobs, type PublicJobsEvidenceStatus } from "@/jobs/read";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import {
  employerPostedPayRange,
  employerStatedPay,
  jobSourceConfirmation,
} from "@/jobs/trust";
import { jobOrganizationId } from "@/organizations/jobOrganizations";
import type { PublicOpeningAttributes } from "@/queries/publicJobProjectionContract";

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
}

export interface PublishedOccupationRead {
  /** O*NET-SOC 2019 code, e.g. "29-1141.00". */
  readonly code: string;
  /** The 2018 SOC detailed occupation, e.g. "29-1141". */
  readonly socCode: string;
  readonly title: string;
}

export interface PublishedEventRead {
  readonly id: string;
  readonly seriesKey: string;
  readonly name: string;
  readonly host: string;
  readonly organizationId: string;
  readonly venue: string;
  readonly placeId: string | null;
  readonly audience: string;
  readonly type: string;
  readonly dateOrCadence: string;
  readonly startDate: string | null;
  readonly upcomingDate: string | null;
  readonly timing: LocalEventTiming | null;
  readonly isRecurring: boolean;
  readonly sourceId: string;
  readonly sourceUrl: string;
  readonly checkedAt: string;
  readonly detailPath: string;
  readonly imagePath: string | null;
  readonly imageAlt: string | null;
  readonly imageSourceUrl: string | null;
  /** Jev's builder-fit score, 0 to 3; null when unscored. Ranks, never shown. */
  readonly builderFit: number | null;
}

export interface PublishedJobsEvidenceRead {
  readonly status: PublicJobsEvidenceStatus["status"];
  readonly checkedAt: string | null;
}

export interface PublishedBuffaloRead {
  readonly jobs: readonly PublishedOpeningRead[];
  readonly events: readonly PublishedEventRead[];
  readonly jobsEvidence: PublishedJobsEvidenceRead;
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

/**
 * Read already-published domain records through the application boundary.
 * This adapter exposes domain truth to queries without compiling a surface.
 */
export function readPublishedBuffalo(today: string): PublishedBuffaloRead {
  const publicJobs = readPublicJobs(today);
  const jobs = publicJobs.jobs.map((job): PublishedOpeningRead => {
    const employer = employerName(job);
    const city = publicCityName(job);
    return {
      id: job.id ?? `${job.sourceId}:${job.title}`,
      title: job.title ?? "Untitled opening",
      description: job.description,
      employer,
      organizationId: jobOrganizationId(employer),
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
      employerPath: `/jobs/employer/${collectionSlug(employer)}`,
      locationPath: city ? `/jobs/location/${collectionSlug(city)}` : null,
      sectorPath: `/jobs/sector/${collectionSlug(job.sector)}`,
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
      alwaysHiring: isAlwaysHiring(
        job.postedAt,
        PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      ),
      sourceConfirmation: jobSourceConfirmation(job, PUBLISHED_JOBS_SNAPSHOT),
      occupation: occupationRead(job),
      postedPay: employerPostedPayRange(job),
    };
  });
  const events = getPublicEvents(today).map((event): PublishedEventRead => {
    const upcomingDate = eventUpcomingDate(event, today);
    return {
      id: event.id,
      seriesKey: eventSeriesKey(event),
      name: event.name,
      host: event.organization.name,
      organizationId: event.organization.id,
      venue: event.place?.label ?? event.venue,
      placeId: event.place?.id ?? null,
      audience: event.audience,
      type: event.type,
      dateOrCadence: event.dateOrCadence,
      startDate: event.startDate,
      upcomingDate,
      timing: parseLocalEventTiming(event.dateOrCadence, upcomingDate),
      isRecurring: event.isRecurring,
      sourceId: event.source.id,
      sourceUrl: event.source.canonicalUrl,
      checkedAt: event.checkedAt,
      detailPath: eventPath(event),
      imagePath: event.imagePath,
      imageAlt: event.imageAlt,
      imageSourceUrl: event.imageSourceUrl,
      builderFit: event.builderFit ?? null,
    };
  });
  const evidence = publicJobs.evidence;
  return {
    jobs,
    events,
    jobsEvidence: { status: evidence.status, checkedAt: evidence.checkedAt },
  };
}
