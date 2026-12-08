import {
  defineQueryProjection,
  type ProjectionEvidence,
  type QueryProjection,
} from "@buffalo/projection-contracts";

import {
  readPublishedBuffalo,
  type PublishedJobsEvidenceRead,
  type PublishedEventRead,
} from "@/composition/publicReads";
import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import { VERIFIED_JOB_BRAND_BY_EMPLOYER } from "@/data/jobBrands";
import { getPublicEvents } from "@/events/publicIndex";
import type { EventReadContext } from "@/events/readContext";
import type { PublishedOpeningRead } from "@/jobs/publicRead";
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
 * Compiling the projection walks every published job and event (about 100 ms
 * of CPU), and a job page asks for it on every render. An instance reuses the
 * default projection for a minute, the same window the Organization record
 * keeps, or until the day or the published events change.
 */
const PROJECTION_WINDOW_MS = 60_000;
let recent: {
  today: string;
  minute: number;
  events: readonly unknown[];
  projection: BuffaloNowProjection;
} | null = null;

/** Compile public domain truth for horizontal, accountless Buffalo surfaces. */
export function getBuffaloNowProjection(
  today = todayIso(),
  generatedAt?: string,
  additionalEvents: readonly BuffaloNowEvent[] = [],
  publishedEvents?: EventReadContext["events"],
): BuffaloNowProjection {
  if (generatedAt || additionalEvents.length > 0 || publishedEvents) {
    return compileBuffaloNowProjection(
      today,
      generatedAt,
      additionalEvents,
      publishedEvents,
    );
  }
  const minute = Math.floor(Date.now() / PROJECTION_WINDOW_MS);
  const events = getPublicEvents(today);
  if (
    recent?.today === today &&
    recent.minute === minute &&
    recent.events === events
  ) {
    return recent.projection;
  }
  const projection = compileBuffaloNowProjection(today);
  recent = { today, minute, events, projection };
  return projection;
}

function compileBuffaloNowProjection(
  today: string,
  generatedAt?: string,
  additionalEvents: readonly BuffaloNowEvent[] = [],
  publishedEvents?: EventReadContext["events"],
): BuffaloNowProjection {
  const compiledAt = generatedAt ?? new Date().toISOString();
  const readAt =
    generatedAt || today === todayIso() ? new Date(compiledAt) : today;
  const jobs: BuffaloNowJob[] = [];
  const events: BuffaloNowEvent[] = [];
  const evidence: ProjectionEvidence[] = [];
  const published = readPublishedBuffalo(today, readAt, publishedEvents);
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
      organizationPath: `/organizations/${organizationSlug}`,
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

  for (const event of [...published.events, ...additionalEvents]) {
    events.push({ ...event });
    evidence.push({
      sourceId: event.sourceId,
      observedAt: isoTimestamp(event.checkedAt),
    });
  }

  return defineQueryProjection({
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
  });
}
