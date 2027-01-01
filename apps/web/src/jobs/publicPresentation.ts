import { jobDeadline } from "./facts";
import { jobScope } from "./jobScope";
import { postedJobKey, readableJobSlug, slugify } from "./jobSlugs";
import type { PublishedJob } from "./publishedSnapshot";
import { employerStatedPay } from "./trust";

import { stableHash } from "@/lib/stableHash";
import {
  isUsCountry,
  isStandaloneWnyPlace,
  usStateCode,
} from "@/places/geography";
import { findWnyMunicipality } from "@/places/wnyMunicipalities";

function stableIdentity(job: PublishedJob): string {
  return [
    job.sourceId,
    job.externalId,
    job.id,
    job.duplicateClusteringKey,
    job.applicationUrl,
  ]
    .filter(Boolean)
    .join(":");
}

export function jobSlug(job: PublishedJob): string {
  const employer = job.employer ?? job.source.organization ?? "buffalo";
  const title = job.title ?? "opening";
  // A job its employer posted keeps its address when they change how to apply.
  const key =
    job.organizationRecord?.posted && job.externalId
      ? postedJobKey(job.sourceId, job.externalId)
      : stableHash(stableIdentity(job));
  return `${readableJobSlug(employer, title)}-${key}`;
}

export function jobPath(job: PublishedJob): string {
  return `/jobs/${jobSlug(job)}`;
}

export function collectionSlug(value: string): string {
  return slugify(value) || stableHash(value);
}

/**
 * Search pages need enough independently published facts to be useful without
 * pretending Buffalo Projects has the employer's full job description.
 */
function jobIndexQuality(job: PublishedJob): number {
  return [
    Boolean(job.title),
    Boolean(employerName(job)),
    Boolean(job.location.display ?? job.location.original),
    Boolean(applicationUrl(job)),
    Boolean(job.checkedAt),
    employerStatedPay(job) !== null,
    job.employmentType !== "unknown",
    job.workMode !== "unknown",
    Boolean(job.postedAt),
    Boolean(jobDeadline(job)),
  ].filter(Boolean).length;
}

const MIN_INDEXABLE_JOB_FACTS = 7;

export function isIndexableJob(job: PublishedJob): boolean {
  return jobIndexQuality(job) >= MIN_INDEXABLE_JOB_FACTS;
}

/**
 * A page carrying the posting's full text has substance of its own. Without
 * it, a page earns indexing only by listing enough facts. `descriptions` is
 * the set of job ids with published full text.
 */
export function hasIndexableJobPage(
  job: PublishedJob,
  descriptions: { has(id: string): boolean },
): boolean {
  return (
    (job.id !== null && descriptions.has(job.id)) ||
    Boolean(job.organizationRecord?.posted && job.description) ||
    isIndexableJob(job)
  );
}

export function employerName(job: PublishedJob): string {
  return job.employer ?? job.source.organization ?? "Official source";
}

export function locationName(job: PublishedJob): string {
  return (
    job.organizationRecord?.location ??
    job.location.display ??
    job.location.original ??
    "Location not listed"
  );
}

/** How every surface labels a US-remote opening at a WNY company. */
export const REMOTE_US_LABEL = "Remote (US)";

/**
 * Public-safe location label for shared surfaces and distribution adapters.
 * Street addresses and postal codes remain outside compiled public payloads.
 */
export function publicLocationName(job: PublishedJob): string {
  // Where the Organization says it is wins over what a source listed.
  if (job.organizationRecord?.location) {
    return job.organizationRecord.location;
  }
  if (jobScope(job) === "remote-us") {
    return REMOTE_US_LABEL;
  }
  const parts = [publicCityName(job), job.location.region, job.location.country]
    .filter((part): part is string => Boolean(part))
    .filter((part, index, values) => values.indexOf(part) === index);
  if (parts.length > 0) {
    return parts.join(", ");
  }
  return job.workMode === "remote" ? "Remote" : "Location not listed";
}

export function applicationUrl(job: PublishedJob): string | null {
  return job.applicationUrl ?? job.url ?? job.source.sourceUrl;
}

export function formatJobValue(value: string): string {
  return value
    .split("_")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

/**
 * The sector a job's field page is grouped by. "unknown" means no source
 * named the field, so it never gets a page, a link or a sitemap entry.
 */
export function sectorCollectionValue(
  sector: string | null | undefined,
): string | null {
  return sector && sector !== "unknown" ? sector : null;
}

/** The job's field page, or the jobs index when no source named the field. */
export function sectorCollectionPath(
  sector: string | null | undefined,
): string {
  const value = sectorCollectionValue(sector);
  return value ? `/jobs/sector/${collectionSlug(value)}` : "/jobs";
}

interface JobCollection {
  readonly slug: string;
  readonly label: string;
  readonly jobs: readonly PublishedJob[];
}

export function buildJobCollections(
  jobs: readonly PublishedJob[],
  readValue: (job: PublishedJob) => string | null,
): JobCollection[] {
  const grouped = new Map<string, { label: string; jobs: PublishedJob[] }>();
  for (const job of jobs) {
    const value = readValue(job)?.trim();
    if (!value) {
      continue;
    }
    const slug = collectionSlug(value);
    const existing = grouped.get(slug);
    if (existing) {
      existing.jobs.push(job);
    } else {
      grouped.set(slug, { label: value, jobs: [job] });
    }
  }
  return [...grouped.entries()]
    .map(([slug, value]) => ({ slug, ...value }))
    .sort(
      (left, right) =>
        right.jobs.length - left.jobs.length ||
        left.label.localeCompare(right.label),
    );
}

export const MIN_INDEXABLE_COLLECTION_JOBS = 3;

export function isIndexableCollection(collection: JobCollection): boolean {
  return collection.jobs.length >= MIN_INDEXABLE_COLLECTION_JOBS;
}

/**
 * The WNY town a posting names, in its canonical spelling, or null. Each place
 * with enough current openings gets a public location page, so the city must
 * be a listed municipality of the eight WNY counties (not "Remote", a state,
 * or New York City), in the US, and stated as New York. A posting without a
 * state still counts for the towns admission already reads as WNY on their
 * own; any other region must name New York. US-remote openings never count
 * toward a town.
 */
export function publicCityName(job: PublishedJob): string | null {
  // A remote opening is not counted on any town's page.
  if (jobScope(job) === "remote-us") {
    return null;
  }
  const { city, region, country } = job.location;
  const place = city ? findWnyMunicipality(city) : null;
  if (!place || (country && !isUsCountry(country.trim()))) {
    return null;
  }
  const state = region ? usStateCode(region) : null;
  if (state === "NY") {
    return place.name;
  }
  return state === null && isStandaloneWnyPlace(place.name) ? place.name : null;
}
