import {
  type AttributedValue,
  type DegreeNeed,
  jobDeadline,
  jobDegree,
  jobSeniority,
  jobWorkMode,
} from "@/jobs/facts";
import {
  collectionSlug,
  formatJobValue,
  isIndexableJob,
  jobPath,
  publicCityName,
  publicLocationName,
  sectorCollectionPath,
} from "@/jobs/publicPresentation";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { employerStatedPay } from "@/jobs/trust";
import { locationJobsPath, employerJobsPath } from "@/lib/pagePaths";

export interface JobObjectViewModel {
  readonly kind: "job-object";
  readonly title: string;
  readonly description: string | null;
  readonly employer: string;
  readonly location: string;
  readonly city: string | null;
  readonly region: string | null;
  readonly country: string | null;
  readonly compensation: string;
  readonly employmentType: string;
  readonly workMode: string;
  readonly education: string;
  readonly seniority: string;
  readonly sector: string;
  readonly postedAt: string | null;
  readonly deadline: string | null;
  readonly checkedAt: string;
  readonly sourceId: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly continuationUrl: string | null;
  readonly detailPath: string;
  readonly employerPath: string;
  readonly sectorPath: string;
  readonly locationPath: string | null;
  readonly indexable: boolean;
}

const DEGREE_LABELS: Record<DegreeNeed, string> = {
  required: "Degree required",
  preferred: "Degree preferred or replaceable by experience",
  not_required: "No degree required",
};

/** Says whether the posting states the value or it was classified. */
function attributeLabel<T extends string>(
  attribute: AttributedValue<T> | null,
  format: (value: T) => string,
): string {
  if (attribute === null) {
    return "Not listed";
  }
  return `${format(attribute.value)} (${attribute.basis === "posting" ? "from the posting" : "classified"})`;
}

/** What a job's own page shows: the published record, labeled for people. */
export function jobView(job: PublishedJob): JobObjectViewModel {
  const employer = job.employer ?? job.source.organization ?? "Official source";
  const city = publicCityName(job);
  return {
    kind: "job-object",
    title: job.title ?? "Untitled opening",
    description: job.description,
    employer,
    location: publicLocationName(job),
    city,
    region: job.location.region,
    country: job.location.country,
    compensation: employerStatedPay(job) ?? "Not listed",
    employmentType: formatJobValue(job.employmentType),
    workMode: attributeLabel(jobWorkMode(job), formatJobValue),
    education: attributeLabel(jobDegree(job), (value) => DEGREE_LABELS[value]),
    seniority: attributeLabel(jobSeniority(job), formatJobValue),
    sector: formatJobValue(job.sector),
    postedAt: job.postedAt,
    deadline: jobDeadline(job),
    checkedAt: job.checkedAt,
    sourceId: job.sourceId,
    sourceLabel:
      job.source.organization ?? job.employer ?? "Original job source",
    sourceUrl: job.source.sourceUrl ?? job.url ?? job.applicationUrl ?? "",
    continuationUrl: job.applicationUrl ?? job.url ?? null,
    detailPath: jobPath(job),
    employerPath: employerJobsPath(collectionSlug(employer)),
    sectorPath: sectorCollectionPath(job.sector),
    locationPath: city ? locationJobsPath(collectionSlug(city)) : null,
    indexable: isIndexableJob(job),
  };
}
