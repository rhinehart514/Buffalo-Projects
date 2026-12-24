import { type ProjectionEvidence, type QueryProjection } from "./projection";
import {
  publishedBuffalo,
  type PublishedJobsEvidenceRead,
  type PublishedEventRead,
} from "./publicReads";

import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import { VERIFIED_JOB_BRAND_BY_EMPLOYER } from "@/data/jobBrands";
import { BUNDLED_EVENT_RECORDS } from "@/events/liveRecords";
import type { EventsRead } from "@/events/publicIndex";
import { eventContextFromSource, readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import type { PublishedOpeningRead } from "@/jobs/publicRead";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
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
 * Compiling the projection walks every published job and event (about 100 ms
 * of CPU), and a job page asks for it on every render. An instance reuses it
 * for a minute, or until the day, the openings or the events change.
 */
const PROJECTION_WINDOW_MS = 60_000;
let recent: {
  jobs: PublishedJobsSnapshot;
  events: EventsRead["events"];
  today: string;
  minute: number;
  projection: BuffaloNowProjection;
} | null = null;

/** Compile public domain truth for horizontal, accountless Buffalo surfaces. */
export function buffaloNowProjection(
  jobs: PublishedJobsSnapshot,
  events: EventsRead,
  generatedAt?: string,
): BuffaloNowProjection {
  if (generatedAt) {
    return compileBuffaloNowProjection(jobs, events, generatedAt);
  }
  const { today } = events;
  const minute = Math.floor(Date.now() / PROJECTION_WINDOW_MS);
  if (
    recent?.jobs === jobs &&
    recent.events === events.events &&
    recent.today === today &&
    recent.minute === minute
  ) {
    return recent.projection;
  }
  const projection = compileBuffaloNowProjection(jobs, events);
  recent = { jobs, events: events.events, today, minute, projection };
  return projection;
}

/** The projection for an entry that needs nothing else from the jobs or events it loads. */
export async function readBuffaloNowProjection(): Promise<BuffaloNowProjection> {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return buffaloNowProjection(jobs, events);
}

/**
 * The bundled jobs and events alone, without what the store published since
 * or what Organizations said. Only for scripts that run with neither
 * (scripts/alerts-digest.ts, tests/support/printJobCollections.ts); the site
 * reads `readBuffaloNowProjection`.
 */
export function getBuffaloNowProjection(
  today = todayIso(),
  generatedAt?: string,
): BuffaloNowProjection {
  return buffaloNowProjection(
    PUBLISHED_JOBS_SNAPSHOT,
    eventContextFromSource(today, BUNDLED_EVENT_RECORDS),
    generatedAt,
  );
}

function compileBuffaloNowProjection(
  jobsSnapshot: PublishedJobsSnapshot,
  eventsRead: EventsRead,
  generatedAt?: string,
): BuffaloNowProjection {
  const { today } = eventsRead;
  const compiledAt = generatedAt ?? new Date().toISOString();
  const readAt =
    generatedAt || today === todayIso() ? new Date(compiledAt) : today;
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
