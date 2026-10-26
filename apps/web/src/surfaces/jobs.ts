import type {
  CompiledSurface,
  GrantedProjectionPermission,
  SurfaceProjectionInput,
} from "@buffalo/surface-runtime";
import { z } from "zod";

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
} from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { employerStatedPay } from "@/jobs/trust";

interface JobOpeningViewFields {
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

const nullableString = z.string().nullable();
const jobOpeningProjectionDataSchema = z.object({
  title: z.string().catch("Untitled opening"),
  employer: z.string().catch("Unknown employer"),
  location: z.string().catch("Location unavailable"),
  description: nullableString.catch(null),
  city: nullableString.catch(null),
  region: nullableString.catch(null),
  country: nullableString.catch(null),
  compensation: z.string().catch("Not listed"),
  employmentType: z.string().catch("Unknown"),
  workMode: z.string().catch("Not listed"),
  education: z.string().catch("Not listed"),
  seniority: z.string().catch("Not listed"),
  sector: z.string().catch("Unknown"),
  postedAt: nullableString.catch(null),
  deadline: nullableString.catch(null),
  checkedAt: z.string().optional(),
  sourceId: z.string().optional(),
  detailPath: z.string().catch("/jobs"),
  employerPath: z.string().catch("/jobs"),
  sectorPath: z.string().catch("/jobs"),
  locationPath: nullableString.catch(null),
  indexable: z.boolean().catch(false),
});

const jobOpeningViewFieldsSchema = z.object({
  title: z.string(),
  description: nullableString,
  employer: z.string(),
  location: z.string(),
  city: nullableString,
  region: nullableString,
  country: nullableString,
  compensation: z.string(),
  employmentType: z.string(),
  workMode: z.string(),
  education: z.string(),
  seniority: z.string(),
  sector: z.string(),
  postedAt: nullableString,
  deadline: nullableString,
  checkedAt: z.string(),
  sourceId: z.string(),
  sourceLabel: z.string(),
  sourceUrl: z.string(),
  continuationUrl: nullableString,
  detailPath: z.string(),
  employerPath: z.string(),
  sectorPath: z.string(),
  locationPath: nullableString,
  indexable: z.boolean(),
}) satisfies z.ZodType<JobOpeningViewFields>;
type JobOpeningViewInput = Parameters<
  typeof jobOpeningViewFieldsSchema.safeParse
>[0];

export interface JobObjectViewModel extends JobOpeningViewFields {
  readonly kind: "job-object";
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

/** Adapt an already-published Job without weakening its source ownership. */
export function projectJobOpening(
  job: PublishedJob,
  permission: GrantedProjectionPermission,
): SurfaceProjectionInput {
  const employer = job.employer ?? job.source.organization ?? "Official source";
  const city = publicCityName(job);
  return {
    id:
      job.id ??
      `${job.sourceId}:${job.externalId ?? job.duplicateClusteringKey}`,
    recordType: "jobs.opening",
    state: "first_use",
    allowedSurfaces: ["object"],
    minimumSurface: "object",
    source: {
      id: job.source.sourceId,
      label: job.source.organization ?? job.employer ?? "Original job source",
      url: job.source.sourceUrl ?? job.url ?? job.applicationUrl ?? "",
    },
    observation: { observedAt: job.checkedAt },
    uncertainty: {
      level: job.evidenceBasis,
      note:
        job.evidenceBasis === "retained-after-failure"
          ? "The source could not be fully refreshed; recent inventory was retained."
          : undefined,
    },
    authority: {
      kind: "source_owner",
      id: job.source.sourceId,
      label: job.source.organization ?? job.employer ?? "Original job source",
    },
    nextAction: {
      id: "source-continuation",
      label: "View at source",
      href: job.applicationUrl ?? job.url,
    },
    permission,
    data: {
      title: job.title,
      description: job.description,
      employer,
      location: publicLocationName(job),
      city,
      region: job.location.region,
      country: job.location.country,
      compensation: employerStatedPay(job) ?? "Not listed",
      employmentType: formatJobValue(job.employmentType),
      workMode: attributeLabel(jobWorkMode(job), formatJobValue),
      education: attributeLabel(
        jobDegree(job),
        (value) => DEGREE_LABELS[value],
      ),
      seniority: attributeLabel(jobSeniority(job), formatJobValue),
      sector: formatJobValue(job.sector),
      postedAt: job.postedAt,
      deadline: jobDeadline(job),
      checkedAt: job.checkedAt,
      sourceId: job.sourceId,
      detailPath: jobPath(job),
      employerPath: `/jobs/employer/${collectionSlug(employer)}`,
      sectorPath: `/jobs/sector/${collectionSlug(job.sector)}`,
      locationPath: city ? `/jobs/location/${collectionSlug(city)}` : null,
      indexable: isIndexableJob(job),
    },
  };
}

function jobOpeningFields(surface: CompiledSurface): JobOpeningViewFields {
  const data = jobOpeningProjectionDataSchema.parse(
    surface.projection.data ?? {},
  );
  return {
    ...data,
    checkedAt: data.checkedAt ?? surface.slots.observation.observedAt,
    sourceId: data.sourceId ?? surface.slots.source.id,
    sourceLabel: surface.slots.source.label,
    sourceUrl: surface.slots.source.url,
    continuationUrl: surface.slots.nextAction.href ?? null,
  };
}

export function renderJobOpeningObject(
  surface: CompiledSurface,
): JobObjectViewModel {
  return { kind: "job-object", ...jobOpeningFields(surface) };
}

export function isJobObjectViewModel(
  value: JobOpeningViewInput,
): value is JobObjectViewModel {
  return jobOpeningViewFieldsSchema
    .extend({ kind: z.literal("job-object") })
    .safeParse(value).success;
}
