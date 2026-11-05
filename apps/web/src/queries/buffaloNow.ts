import {
  defineQueryProjection,
  type ProjectionEvidence,
  type QueryProjection,
} from "@buffalo/projection-contracts";
import type { JobPay } from "@buffalo/schema";

import {
  readPublishedBuffalo,
  type PublishedJobsEvidenceRead,
  type PublishedOccupationRead,
} from "@/composition/publicReads";
import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import type { LocalEventTiming } from "@/events/eventTiming";
import type { JobSourceConfirmation } from "@/jobs/listingTrust";
import { createDerivedPublicOrganizationLookup } from "@/organizations/publicIndex";
import type { PublicOpeningAttributes } from "@/queries/publicJobProjectionContract";
import { todayIso } from "@/time/buffaloDate";

export interface BuffaloNowJob {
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
  readonly image: BuffaloNowImage | null;
  readonly markerImage?: BuffaloNowImage | null;
  readonly employerPath: string;
  readonly organizationPath?: string;
  readonly locationPath: string | null;
  readonly sectorPath: string;
  readonly openingKind?: string;
  /** @deprecated Compatibility with existing public adapters. */
  readonly opportunityKind?: string;
  readonly sector?: string;
  readonly workMode?: string;
  readonly employmentType?: string;
  readonly annualMinimumPay?: number | null;
  readonly attributes?: PublicOpeningAttributes;
  readonly skills?: readonly string[];
  /** Accepted Jev builder fit from 0 to 1, or null when unknown. */
  readonly builderFit?: number | null;
  /** The employer's own posted date, or null when the source has none. */
  readonly postedAt?: string | null;
  /** Posted more than 180 days before the snapshot: shown under "Always hiring". */
  readonly alwaysHiring?: boolean;
  /** What the snapshot's source run proves about the job still being listed. */
  readonly sourceConfirmation?: JobSourceConfirmation;
  /** Jev's O*NET-SOC pick; shown only with `ONET_ATTRIBUTION`. */
  readonly occupation?: PublishedOccupationRead | null;
  /** The employer's posted pay as amounts; null when none is a posted rate. */
  readonly postedPay?: JobPay | null;
}

export interface BuffaloNowEvent {
  readonly id: string;
  readonly seriesKey?: string;
  readonly name: string;
  readonly host: string;
  readonly organizationId: string;
  readonly venue: string;
  readonly placeId: string | null;
  readonly audience: string;
  readonly type: string;
  readonly dateOrCadence: string;
  readonly startDate: string | null;
  readonly upcomingDate?: string | null;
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

const VERIFIED_JOB_BRAND_BY_EMPLOYER: ReadonlyMap<
  string,
  { marker: BuffaloNowImage; image: BuffaloNowImage }
> = new Map([
  [
    "Tapecon",
    {
      marker: {
        localPath: "/jobs/brands/tapecon-mark.png",
        alt: "Tapecon mark",
        sourceUrl: "https://www.tapecon.com/",
      },
      image: {
        localPath: "/jobs/brands/tapecon.png",
        alt: "Tapecon logo",
        sourceUrl: "https://www.tapecon.com/",
      },
    },
  ],
  [
    "Odoo",
    {
      marker: {
        localPath: "/jobs/brands/odoo-mark.png",
        alt: "Odoo mark",
        sourceUrl: "https://www.odoo.com/page/brand-assets",
      },
      image: {
        localPath: "/jobs/brands/odoo.png",
        alt: "Odoo logo",
        sourceUrl: "https://www.odoo.com/page/brand-assets",
      },
    },
  ],
]);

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

function fallbackOrganizationSlug(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "organization"
  );
}

/** Compile public domain truth for horizontal, accountless Buffalo surfaces. */
export function getBuffaloNowProjection(
  today = todayIso(),
  generatedAt = new Date().toISOString(),
  additionalEvents: readonly BuffaloNowEvent[] = [],
): BuffaloNowProjection {
  const jobs: BuffaloNowJob[] = [];
  const events: BuffaloNowEvent[] = [];
  const evidence: ProjectionEvidence[] = [];
  const published = readPublishedBuffalo(today);
  const findOrganization = createDerivedPublicOrganizationLookup();

  for (const job of published.jobs) {
    const employer = job.employer;
    const organizationSlug =
      findOrganization(job.organizationId)?.slug ??
      fallbackOrganizationSlug(employer);
    const verifiedBrand = VERIFIED_JOB_BRAND_BY_EMPLOYER.get(employer);
    const sourceImage = JOB_MARKER_IMAGE_BY_SOURCE.get(job.sourceId);
    jobs.push({
      id: job.id,
      title: job.title,
      description: job.description,
      employer,
      organizationId: job.organizationId,
      location: job.location,
      city: job.city,
      pay: job.pay,
      deadline: job.deadline,
      applicationUrl: job.applicationUrl,
      sourceId: job.sourceId,
      sourceUrl: job.sourceUrl,
      sourceName: job.sourceName,
      checkedAt: job.checkedAt,
      detailPath: job.detailPath,
      employerPath: job.employerPath,
      organizationPath: `/organizations/${organizationSlug}`,
      locationPath: job.locationPath,
      sectorPath: job.sectorPath,
      image: verifiedBrand?.image ?? null,
      markerImage:
        verifiedBrand?.marker ??
        (sourceImage
          ? {
              localPath: sourceImage.localPath,
              alt: `${employer} mark`,
              sourceUrl: sourceImage.imageSourceUrl,
            }
          : null),
      openingKind: job.openingKind,
      opportunityKind: job.opportunityKind,
      sector: job.sector,
      workMode: job.workMode,
      employmentType: job.employmentType,
      annualMinimumPay: job.annualMinimumPay,
      attributes: job.attributes,
      skills: job.skills,
      builderFit: job.builderFit,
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
    events.push({
      id: event.id,
      seriesKey: event.seriesKey,
      name: event.name,
      host: event.host,
      organizationId: event.organizationId,
      venue: event.venue,
      placeId: event.placeId,
      audience: event.audience,
      type: event.type,
      dateOrCadence: event.dateOrCadence,
      startDate: event.startDate,
      upcomingDate: event.upcomingDate,
      timing: event.timing,
      isRecurring: event.isRecurring,
      sourceId: event.sourceId,
      sourceUrl: event.sourceUrl,
      checkedAt: event.checkedAt,
      detailPath: event.detailPath,
      imagePath: event.imagePath,
      imageAlt: event.imageAlt,
      imageSourceUrl: event.imageSourceUrl,
      builderFit: event.builderFit,
    });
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
    generatedAt,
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
