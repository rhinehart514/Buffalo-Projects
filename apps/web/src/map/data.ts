import { buildPublicMapItems } from "./publicMap";
import type { PublicMapItem } from "./types";

import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import {
  PUBLIC_EVENTS,
  eventPath,
  eventSeriesKey,
  eventUpcomingDate,
} from "@/events/publicIndex";
import {
  applicationUrl,
  collectionSlug,
  employerName,
  formatCompensation,
  getPublicJobs,
  jobPath,
  locationName,
} from "@/jobs/publicIndex";

const JOB_MARKER_IMAGE_BY_SOURCE = new Map<
  string,
  (typeof JOB_SOURCE_IMAGES)[number]
>(
  JOB_SOURCE_IMAGES.filter((image) =>
    /(?:logo|mark|wordmark|favicon|icon)/i.test(image.kind),
  ).map((image) => [image.sourceId, image]),
);

type VerifiedJobBrand = {
  marker: { localPath: string; alt: string; sourceUrl: string };
  image: { localPath: string; alt: string; sourceUrl: string };
};

const VERIFIED_JOB_BRAND_BY_EMPLOYER: ReadonlyMap<string, VerifiedJobBrand> =
  new Map([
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

/** Build the compact, public-safe payload consumed by the accountless map. */
export function getPublicMapItems(
  today = new Date().toISOString().slice(0, 10),
): PublicMapItem[] {
  return buildPublicMapItems({
    today,
    jobs: getPublicJobs(today).map((job) => {
      const employer = employerName(job);
      const verifiedBrand = VERIFIED_JOB_BRAND_BY_EMPLOYER.get(employer);
      const sourceImage = JOB_MARKER_IMAGE_BY_SOURCE.get(job.sourceId);
      return {
        id: job.id ?? `${job.sourceId}:${job.title}`,
        title: job.title ?? "Untitled opening",
        description: job.description,
        employer,
        location: locationName(job),
        pay:
          formatCompensation(job) === "Not listed"
            ? null
            : formatCompensation(job),
        deadline: job.deadline,
        applicationUrl: applicationUrl(job),
        sourceUrl: job.source.sourceUrl,
        sourceName: job.source.organization ?? employer,
        checkedAt: job.checkedAt,
        detailPath: jobPath(job),
        employerPath: `/jobs/employer/${collectionSlug(employer)}`,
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
        opportunityKind: job.opportunityKind,
        sector: job.sector,
        workMode: job.workMode,
        employmentType: job.employmentType,
        annualMinimumPay: job.compensation?.annualMin ?? null,
      };
    }),
    events: PUBLIC_EVENTS.map((event) => ({
      id: event.id,
      seriesKey: eventSeriesKey(event),
      name: event.name,
      host: event.host,
      venue: event.venue,
      audience: event.audience,
      type: event.type,
      dateOrCadence: event.dateOrCadence,
      startDate: event.startDate,
      upcomingDate: eventUpcomingDate(event, today),
      isRecurring: event.isRecurring,
      status: event.status,
      sourceUrl: event.sourceUrl,
      detailPath: eventPath(event),
      imagePath: event.imagePath,
      imageAlt: event.imageAlt,
      imageSourceUrl: event.imageSourceUrl,
    })),
  });
}
