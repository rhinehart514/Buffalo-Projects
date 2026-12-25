import type { ProjectionEvidence, QueryProjection } from "./projection";
import {
  publishedBuffalo,
  type PublishedEventRead,
  type PublishedJobsEvidenceRead,
} from "./publicReads";

import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import { VERIFIED_JOB_BRAND_BY_EMPLOYER } from "@/data/jobBrands";
import type { EventsRead } from "@/events/publicIndex";
import type { PublishedOpeningRead } from "@/jobs/publicRead";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { organizationPath } from "@/lib/pagePaths";
import { createOrganizationEvidenceLookup } from "@/organizations/identityEvidence";
import { organizationMark } from "@/organizations/marks";
import { organizationSlugPart } from "@/publicData/organizationIdentity";
import { todayIso } from "@/time/buffaloDate";

export interface BuffaloNowJob extends PublishedOpeningRead {
  readonly image: BuffaloNowImage | null;
  readonly markerImage?: BuffaloNowImage | null;
  readonly organizationPath?: string;
}

export type BuffaloNowEvent = Omit<
  PublishedEventRead,
  "seriesKey" | "upcomingDate"
> & {
  readonly seriesKey?: string;
  readonly upcomingDate?: string | null;
};

interface BuffaloNowImage {
  readonly localPath: string;
  readonly alt: string;
  readonly sourceUrl: string;
}

export interface BuffaloNowProjectionData {
  readonly asOf: string;
  readonly activeDomains: readonly ["jobs", "events"];
  readonly counts: {
    readonly currentOpenings: number;
    readonly upcomingEvents: number;
  };
  readonly jobs: readonly BuffaloNowJob[];
  readonly events: readonly BuffaloNowEvent[];
  readonly jobsEvidence: PublishedJobsEvidenceRead;
}

export type BuffaloNowProjection = QueryProjection<
  "buffalo-now",
  BuffaloNowProjectionData
>;

const JOB_MARKER_IMAGE_BY_SOURCE = new Map<
  string,
  (typeof JOB_SOURCE_IMAGES)[number]
>(
  JOB_SOURCE_IMAGES.filter((image) =>
    /(?:logo|mark|wordmark|favicon|icon)/i.test(image.kind),
  ).map((image) => [image.sourceId, image]),
);

function isoTimestamp(value: string): string {
  return value.includes("T")
    ? value
    : new Date(`${value}T00:00:00.000Z`).toISOString();
}

function uniqueEvidence(
  evidence: readonly ProjectionEvidence[],
): readonly ProjectionEvidence[] {
  return [
    ...new Map(
      evidence.map((entry) => [`${entry.sourceId}:${entry.observedAt}`, entry]),
    ).values(),
  ];
}

function currentEventCount(events: readonly BuffaloNowEvent[]): number {
  return new Set(events.map((event) => event.seriesKey || event.id)).size;
}

/**
 * The moment openings are checked against: now, or the day asked for when
 * that is not today.
 */
export function projectionReadAt(
  today: string,
  generatedAt?: string,
): Date | string {
  return generatedAt || today === todayIso()
    ? new Date(generatedAt ?? Date.now())
    : today;
}

/**
 * The projection for the jobs and events it is given. It loads neither, so a
 * script can compile a published state that isn't the live one.
 */
export function compileBuffaloNowProjection(
  jobsSnapshot: PublishedJobsSnapshot,
  eventsRead: EventsRead,
  generatedAt?: string,
  readAt: Date | string = projectionReadAt(eventsRead.today, generatedAt),
): BuffaloNowProjection {
  const { today } = eventsRead;
  const compiledAt = generatedAt ?? new Date().toISOString();
  const jobs: BuffaloNowJob[] = [];
  const events: BuffaloNowEvent[] = [];
  const evidence: ProjectionEvidence[] = [];
  const published = publishedBuffalo(jobsSnapshot, eventsRead, readAt);
  const findOrganization = createOrganizationEvidenceLookup([
    ...published.jobs.map((job) => ({
      id: job.organizationId,
      name: job.employer,
      observedAt: job.checkedAt,
    })),
    ...published.events.map((event) => ({
      id: event.organizationId,
      name: event.host,
      observedAt: event.checkedAt,
    })),
  ]);

  for (const job of published.jobs) {
    const employer = job.employer;
    const organizationSlug =
      findOrganization(job.organizationId)?.slug ??
      (organizationSlugPart(employer) || "organization");
    const verifiedBrand = VERIFIED_JOB_BRAND_BY_EMPLOYER.get(employer);
    const sourceImage = JOB_MARKER_IMAGE_BY_SOURCE.get(job.sourceId);
    // The employer's own logo by its name, as its job page shows it, before
    // any image keyed to the listing source.
    const employerMark = organizationMark(employer);
    jobs.push({
      ...job,
      organizationPath: organizationPath(organizationSlug),
      image: verifiedBrand?.image ?? null,
      markerImage:
        verifiedBrand?.marker ??
        (employerMark
          ? {
              localPath: employerMark.src,
              alt: `${employer} logo`,
              sourceUrl: employerMark.sourceUrl,
            }
          : null) ??
        (sourceImage
          ? {
              localPath: sourceImage.localPath,
              alt: `${employer} mark`,
              sourceUrl: sourceImage.imageSourceUrl,
            }
          : null),
      postedAt: job.postedAt ?? null,
      alwaysHiring: job.alwaysHiring ?? false,
      sourceConfirmation: job.sourceConfirmation,
      occupation: job.occupation ?? null,
      postedPay: job.postedPay ?? null,
    });
    evidence.push({
      sourceId: job.sourceId,
      observedAt: isoTimestamp(job.checkedAt),
    });
  }

  for (const event of published.events) {
    events.push({ ...event });
    evidence.push({
      sourceId: event.sourceId,
      observedAt: isoTimestamp(event.checkedAt),
    });
  }

  return {
    contractVersion: "1.0.0",
    id: "public.buffalo-now",
    kind: "buffalo-now",
    version: "1.0.0",
    generatedAt: compiledAt,
    scope: { kind: "public" },
    evidence: uniqueEvidence(evidence),
    data: {
      asOf: today,
      activeDomains: ["jobs", "events"],
      counts: {
        currentOpenings: jobs.length,
        upcomingEvents: currentEventCount(events),
      },
      jobs,
      events,
      jobsEvidence: published.jobsEvidence,
    },
  };
}
