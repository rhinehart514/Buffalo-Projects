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
  sectorCollectionPath,
} from "@/jobs/publicPresentation";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { employerStatedPay } from "@/jobs/trust";

const nullableString = z.string().nullable();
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
});
type JobOpeningViewFields = Readonly<
  z.infer<typeof jobOpeningViewFieldsSchema>
>;

const jobOpeningProjectionDataSchema = jobOpeningViewFieldsSchema
  .omit({
    sourceLabel: true,
    sourceUrl: true,
    continuationUrl: true,
  })
  .extend({
    title: jobOpeningViewFieldsSchema.shape.title.catch("Untitled opening"),
    employer:
      jobOpeningViewFieldsSchema.shape.employer.catch("Unknown employer"),
    location: jobOpeningViewFieldsSchema.shape.location.catch(
      "Location unavailable",
    ),
    description: jobOpeningViewFieldsSchema.shape.description.catch(null),
    city: jobOpeningViewFieldsSchema.shape.city.catch(null),
    region: jobOpeningViewFieldsSchema.shape.region.catch(null),
    country: jobOpeningViewFieldsSchema.shape.country.catch(null),
    compensation:
      jobOpeningViewFieldsSchema.shape.compensation.catch("Not listed"),
    employmentType:
      jobOpeningViewFieldsSchema.shape.employmentType.catch("Unknown"),
    workMode: jobOpeningViewFieldsSchema.shape.workMode.catch("Not listed"),
    education: jobOpeningViewFieldsSchema.shape.education.catch("Not listed"),
    seniority: jobOpeningViewFieldsSchema.shape.seniority.catch("Not listed"),
    sector: jobOpeningViewFieldsSchema.shape.sector.catch("Unknown"),
    postedAt: jobOpeningViewFieldsSchema.shape.postedAt.catch(null),
    deadline: jobOpeningViewFieldsSchema.shape.deadline.catch(null),
    checkedAt: jobOpeningViewFieldsSchema.shape.checkedAt.optional(),
    sourceId: jobOpeningViewFieldsSchema.shape.sourceId.optional(),
    detailPath: jobOpeningViewFieldsSchema.shape.detailPath.catch("/jobs"),
    employerPath: jobOpeningViewFieldsSchema.shape.employerPath.catch("/jobs"),
    sectorPath: jobOpeningViewFieldsSchema.shape.sectorPath.catch("/jobs"),
    locationPath: jobOpeningViewFieldsSchema.shape.locationPath.catch(null),
    indexable: jobOpeningViewFieldsSchema.shape.indexable.catch(false),
  });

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
      sectorPath: sectorCollectionPath(job.sector),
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
