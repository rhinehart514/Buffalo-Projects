import {
  JOB_SOURCE_IMAGES,
  type JobSourceImageManifestEntry,
} from "@/data/job-source-images";
import { jobImageOrganizationKey } from "@/jobs/sourceImages";

export interface JobsSourceImage {
  localPath: string;
  alt: string;
  kind: string;
  provenance: string;
  sourceUrl: string;
  uncertainty: string;
}

const IMAGE_BY_SOURCE_ID = new Map<string, JobSourceImageManifestEntry>(
  JOB_SOURCE_IMAGES.map((entry) => [entry.sourceId, entry]),
);
const IMAGE_BY_ORGANIZATION = new Map<string, JobSourceImageManifestEntry>();
for (const entry of JOB_SOURCE_IMAGES) {
  const key = jobImageOrganizationKey(entry.organization);
  if (key && !IMAGE_BY_ORGANIZATION.has(key)) {
    IMAGE_BY_ORGANIZATION.set(key, entry);
  }
}

function imageAlt(kind: string, organization: string): string {
  if (/(?:logo|mark|wordmark|favicon|icon|badge)/i.test(kind)) {
    return `${organization} mark`;
  }
  if (/(?:photo|hero|social|banner|thumbnail)/i.test(kind)) {
    return `${organization} source image`;
  }
  return `${organization} careers image`;
}

function toSourceImage(
  candidate: JobSourceImageManifestEntry,
  organization: string,
): JobsSourceImage {
  return {
    localPath: candidate.localPath,
    alt: imageAlt(candidate.kind, organization),
    kind: candidate.kind,
    provenance: candidate.directPublisherRelationship,
    sourceUrl: candidate.imageSourceUrl,
    uncertainty: candidate.uncertainty,
  };
}

/** Prefer canonical source identity, then reuse an audited employer image for board listings. */
export function sourceImageFor(
  sourceId: string,
  employer: string,
): JobsSourceImage | null {
  const sourceMatch = IMAGE_BY_SOURCE_ID.get(sourceId);
  if (sourceMatch) {
    return toSourceImage(sourceMatch, employer);
  }

  const employerKey = jobImageOrganizationKey(employer);
  if (!employerKey) {
    return null;
  }
  const employerMatch = IMAGE_BY_ORGANIZATION.get(employerKey);
  return employerMatch ? toSourceImage(employerMatch, employer) : null;
}
