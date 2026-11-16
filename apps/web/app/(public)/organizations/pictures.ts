import { JOB_SOURCE_IMAGES } from "@/data/job-source-images";
import { VERIFIED_JOB_BRAND_BY_EMPLOYER } from "@/data/jobBrands";
import { eventPath, getPublicEvents } from "@/events/publicIndex";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";

/** A picture we already hold on our own origin, with what it shows. */
export interface OrganizationPicture {
  readonly src: string;
  readonly alt: string;
  /** A logo sits inside the tile; a photo fills it. */
  readonly kind: "logo" | "photo";
}

/** Where a row or page finds a real picture; every answer may be null. */
export interface OrganizationPictures {
  /** The organization's own mark, from a verified brand or its careers source. */
  readonly mark: (
    projection: OrganizationPublicProjectionV1,
  ) => OrganizationPicture | null;
  /** The picture an event's organizer published, by the event's page path. */
  readonly event: (href: string) => OrganizationPicture | null;
}

export const NO_PICTURES: OrganizationPictures = {
  mark: () => null,
  event: () => null,
};

const LOGO_KIND = /(?:logo|mark|wordmark|favicon|icon)/iu;

/**
 * Pictures from what the product already caches: a verified brand mark, the
 * mark read from the organization's own careers source, and event images its
 * organizer published. Nothing is fetched or guessed.
 */
export function organizationPictures(): OrganizationPictures {
  const markBySource = new Map<string, string>(
    JOB_SOURCE_IMAGES.filter((image) => LOGO_KIND.test(image.kind)).map(
      (image) => [image.sourceId, image.localPath],
    ),
  );
  const eventImages = new Map<string, OrganizationPicture>();
  for (const event of getPublicEvents()) {
    if (event.imagePath) {
      eventImages.set(eventPath(event), {
        src: event.imagePath,
        alt: event.imageAlt ?? event.name,
        kind: "photo",
      });
    }
  }
  return {
    mark(projection) {
      const name = projection.organization.displayName;
      const verified = VERIFIED_JOB_BRAND_BY_EMPLOYER.get(name);
      if (verified) {
        return {
          src: verified.marker.localPath,
          alt: verified.marker.alt,
          kind: "logo",
        };
      }
      for (const job of projection.jobs) {
        const src = markBySource.get(job.sourceId);
        if (src) {
          return { src, alt: `${name} mark`, kind: "logo" };
        }
      }
      return null;
    },
    event: (href) => eventImages.get(href) ?? null,
  };
}
