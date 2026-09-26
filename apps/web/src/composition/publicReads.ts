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
  jobSeniority,
  jobWorkMode,
  skillTags,
} from "@/jobs/facts";
import {
  applicationUrl,
  collectionSlug,
  employerName,
  formatCompensation,
  getPublicJobs,
  getPublicJobsEvidenceStatus,
  type PublicJobsEvidenceStatus,
  jobPath,
  publicCityName,
  publicLocationName,
} from "@/jobs/publicIndex";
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

/**
 * Read already-published domain records through the application boundary.
 * This adapter exposes domain truth to queries without compiling a surface.
 */
export function readPublishedBuffalo(today: string): PublishedBuffaloRead {
  const jobs = getPublicJobs(today).map((job): PublishedOpeningRead => {
    const employer = employerName(job);
    const compensation = formatCompensation(job);
    const city = publicCityName(job);
    return {
      id: job.id ?? `${job.sourceId}:${job.title}`,
      title: job.title ?? "Untitled opening",
      description: job.description,
      employer,
      organizationId: jobOrganizationId(employer),
      location: publicLocationName(job),
      city,
      pay: compensation === "Not listed" ? null : compensation,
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
  const evidence = getPublicJobsEvidenceStatus(today);
  return {
    jobs,
    events,
    jobsEvidence: { status: evidence.status, checkedAt: evidence.checkedAt },
  };
}
