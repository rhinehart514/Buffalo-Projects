import {
  defineQueryProjection,
  type QueryProjection,
} from "@buffalo/projection-contracts";

import type { BuffaloNowJob, BuffaloNowProjection } from "./buffaloNow";

import {
  MIN_INDEXABLE_COLLECTION_JOBS,
  sectorCollectionValue,
} from "@/jobs/publicPresentation";
import { MIN_INDEXABLE_ROLE_JOBS, rolePath } from "@/jobs/roles";

export type JobCollectionKind = "employer" | "location" | "sector" | "role";

export interface JobCollectionLink {
  readonly href: string;
  readonly label: string;
  readonly count: number;
}

export interface JobCollectionRelatedGroup {
  readonly title: string;
  readonly links: readonly JobCollectionLink[];
}

export interface JobCollectionProjectionData {
  readonly asOf: string;
  readonly collection: {
    readonly kind: JobCollectionKind;
    readonly slug: string;
    readonly label: string;
    readonly indexable: boolean;
  };
  readonly jobs: readonly BuffaloNowJob[];
  readonly facts: {
    readonly employers: number;
    readonly locations: number;
    readonly sectors: number;
    readonly listingsWithPay: number;
    readonly fullTime: number;
    readonly partTime: number;
    readonly sources: number;
    readonly latestCheck: string | null;
  };
  readonly relatedGroups: readonly JobCollectionRelatedGroup[];
}

export type JobCollectionProjection = QueryProjection<
  "buffalo-now",
  JobCollectionProjectionData
>;

/** Role pages need more openings: one occupation code is a narrow sample. */
function minimumIndexableJobs(kind: JobCollectionKind): number {
  return kind === "role"
    ? MIN_INDEXABLE_ROLE_JOBS
    : MIN_INDEXABLE_COLLECTION_JOBS;
}

function pathFor(kind: JobCollectionKind, job: BuffaloNowJob): string | null {
  if (kind === "employer") {
    return job.employerPath;
  }
  if (kind === "location") {
    return job.locationPath;
  }
  if (kind === "role") {
    return job.occupation ? rolePath(job.occupation.title) : null;
  }
  return sectorCollectionValue(job.sector) ? job.sectorPath : null;
}

function labelFor(kind: JobCollectionKind, job: BuffaloNowJob): string | null {
  if (kind === "employer") {
    return job.employer;
  }
  if (kind === "location") {
    return job.city;
  }
  if (kind === "role") {
    return job.occupation?.title ?? null;
  }
  const sector = sectorCollectionValue(job.sector);
  if (!sector) {
    return null;
  }
  return (
    Object.entries(SECTOR_LABELS).find(([key]) => key === sector)?.[1] ??
    sector
      .split("_")
      .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
      .join(" ")
  );
}

// Page names for sector collections; the enum values read as two nouns
// ("Finance Insurance") without them.
const SECTOR_LABELS = {
  public_service: "Government & Public Service",
  arts_culture: "Arts & Culture",
  nonprofit_community: "Nonprofit & Community",
  finance_insurance: "Finance & Insurance",
  construction_trades: "Construction & Skilled Trades",
  energy_utilities: "Energy & Utilities",
  logistics_transportation: "Logistics & Transportation",
  retail_hospitality_food: "Retail, Hospitality & Food",
  training_apprenticeship: "Training & Apprenticeships",
} as const;

function slugFromPath(path: string): string {
  return path.split("/").at(-1) ?? path;
}

interface CollectionGroup {
  readonly kind: JobCollectionKind;
  readonly slug: string;
  readonly label: string;
  readonly jobs: readonly BuffaloNowJob[];
}

function groupsFor(
  kind: JobCollectionKind,
  jobs: readonly BuffaloNowJob[],
): readonly CollectionGroup[] {
  const groups = new Map<string, { label: string; jobs: BuffaloNowJob[] }>();
  for (const job of jobs) {
    const path = pathFor(kind, job);
    const label = labelFor(kind, job);
    if (!path || !label) {
      continue;
    }
    const slug = slugFromPath(path);
    const current = groups.get(slug);
    if (current) {
      current.jobs.push(job);
    } else {
      groups.set(slug, { label, jobs: [job] });
    }
  }
  return [...groups.entries()]
    .map(([slug, group]) => ({ kind, slug, ...group }))
    .sort(
      (left, right) =>
        right.jobs.length - left.jobs.length ||
        left.label.localeCompare(right.label),
    );
}

export function listJobCollectionSlugs(
  kind: JobCollectionKind,
  projection: { data: { jobs: readonly BuffaloNowJob[] } },
): readonly string[] {
  return groupsFor(kind, projection.data.jobs).map(({ slug }) => slug);
}

const BROWSE_LABELS: Record<JobCollectionKind, (label: string) => string> = {
  sector: (label) => `${label} jobs`,
  location: (label) => `Jobs in ${label}`,
  employer: (label) => `${label} jobs`,
  role: (label) => label,
};

/**
 * Every job hub search engines may list (fields, towns, employers, roles),
 * largest first within each kind, as plain links. The /jobs map renders them
 * server-side so crawlers reach the hubs, and through them each job page,
 * from the page they visit most.
 */
export function listJobBrowseLinks(
  projection: BuffaloNowProjection,
): readonly { href: string; label: string }[] {
  const kinds: readonly JobCollectionKind[] = [
    "sector",
    "location",
    "employer",
    "role",
  ];
  return kinds.flatMap((kind) =>
    groupsFor(kind, projection.data.jobs)
      .filter((group) => group.jobs.length >= minimumIndexableJobs(kind))
      .flatMap((group) => {
        const href = pathFor(kind, group.jobs[0]!);
        return href ? [{ href, label: BROWSE_LABELS[kind](group.label) }] : [];
      }),
  );
}

function relatedLinks(
  kind: JobCollectionKind,
  selectedIds: ReadonlySet<string>,
  jobs: readonly BuffaloNowJob[],
): readonly JobCollectionLink[] {
  return (
    groupsFor(kind, jobs)
      // A role link leads only to a role page search engines may list.
      .filter(
        (group) =>
          kind !== "role" || group.jobs.length >= MIN_INDEXABLE_ROLE_JOBS,
      )
      .map((group) => ({
        href: pathFor(kind, group.jobs[0]!) ?? "/jobs",
        label: group.label,
        count: group.jobs.filter((job) => selectedIds.has(job.id)).length,
      }))
      .filter((link) => link.count > 0)
      .sort(
        (left, right) =>
          right.count - left.count || left.label.localeCompare(right.label),
      )
      .slice(0, 8)
  );
}

function relatedGroups(
  kind: JobCollectionKind,
  jobs: readonly BuffaloNowJob[],
  allJobs: readonly BuffaloNowJob[],
): readonly JobCollectionRelatedGroup[] {
  const ids = new Set(jobs.map((job) => job.id));
  const groups: [string, JobCollectionKind][] =
    kind === "employer"
      ? [
          ["Places represented", "location"],
          ["Fields represented", "sector"],
        ]
      : kind === "location"
        ? [
            ["Employers hiring here", "employer"],
            ["Fields represented", "sector"],
            ["Roles", "role"],
          ]
        : kind === "sector"
          ? [
              ["Employers hiring", "employer"],
              ["Places represented", "location"],
              ["Roles", "role"],
            ]
          : [
              ["Employers hiring", "employer"],
              ["Places represented", "location"],
            ];
  return groups
    .map(([title, relatedKind]) => ({
      title,
      links: relatedLinks(relatedKind, ids, allJobs),
    }))
    .filter((group) => group.links.length > 0);
}

/** Nearby places for the town hubs with demonstrated search demand. */
const NEARBY_JOB_TOWNS = {
  amherst: ["getzville", "williamsville", "tonawanda", "kenmore", "buffalo"],
  getzville: [
    "amherst",
    "williamsville",
    "tonawanda",
    "north-tonawanda",
    "clarence",
  ],
  kenmore: ["tonawanda", "buffalo", "amherst", "north-tonawanda"],
  buffalo: ["kenmore", "cheektowaga", "tonawanda", "west-seneca", "amherst"],
  cheektowaga: [
    "depew",
    "buffalo",
    "williamsville",
    "lancaster",
    "west-seneca",
  ],
  williamsville: ["amherst", "getzville", "clarence", "cheektowaga", "depew"],
  tonawanda: ["kenmore", "north-tonawanda", "amherst", "getzville", "buffalo"],
  "orchard-park": [
    "hamburg",
    "west-seneca",
    "blasdell",
    "east-aurora",
    "lackawanna",
  ],
  "niagara-falls": [
    "sanborn",
    "lewiston",
    "grand-island",
    "north-tonawanda",
    "tonawanda",
  ],
} as const;

export function nearbyJobTownSlugs(slug: string): readonly string[] {
  return (
    Object.entries(NEARBY_JOB_TOWNS).find(([town]) => town === slug)?.[1] ?? []
  );
}

/**
 * Town pages link to each other, so each one is a step from the rest. Only
 * towns with an indexable page are offered, so the links lead somewhere a
 * searcher can land.
 */
function otherLocationsGroup(
  slug: string,
  jobs: readonly BuffaloNowJob[],
): readonly JobCollectionRelatedGroup[] {
  const nearby = nearbyJobTownSlugs(slug);
  const links = groupsFor("location", jobs)
    .filter(
      (group) =>
        group.slug !== slug &&
        (!nearby.length || nearby.includes(group.slug)) &&
        group.jobs.length >= MIN_INDEXABLE_COLLECTION_JOBS,
    )
    .slice(0, 8)
    .map((group) => ({
      href: pathFor("location", group.jobs[0]!) ?? "/jobs",
      label: group.label,
      count: group.jobs.length,
    }));
  return links.length
    ? [
        {
          title: nearby.length ? "Nearby towns hiring" : "Other towns hiring",
          links,
        },
      ]
    : [];
}

export function jobCollectionEvidence(
  projection: BuffaloNowProjection,
  jobs: readonly BuffaloNowJob[],
) {
  const sourceIds = new Set(jobs.map((job) => job.sourceId));
  return projection.evidence.filter((entry) => sourceIds.has(entry.sourceId));
}

export function jobCollectionFacts(
  jobs: readonly BuffaloNowJob[],
): JobCollectionProjectionData["facts"] {
  const sourceIds = new Set(jobs.map((job) => job.sourceId));
  const cities = new Set(jobs.map((job) => job.city).filter(Boolean));
  const checks = jobs.map((job) => job.checkedAt).sort();
  return {
    employers: new Set(jobs.map((job) => job.employer)).size,
    locations: cities.size,
    sectors: new Set(
      jobs.map((job) => sectorCollectionValue(job.sector)).filter(Boolean),
    ).size,
    listingsWithPay: jobs.filter((job) => job.pay).length,
    fullTime: jobs.filter((job) => job.employmentType === "full_time").length,
    partTime: jobs.filter((job) => job.employmentType === "part_time").length,
    sources: sourceIds.size,
    latestCheck: checks.at(-1) ?? null,
  };
}

export function getJobCollectionProjection(
  kind: JobCollectionKind,
  slug: string,
  buffaloNow: BuffaloNowProjection,
): JobCollectionProjection | null {
  const jobs = buffaloNow.data.jobs;
  const group = groupsFor(kind, jobs).find(
    (candidate) => candidate.slug === slug,
  );
  if (!group) {
    return null;
  }

  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "public.jobs-collection",
    kind: "buffalo-now",
    version: "1.0.0",
    generatedAt: buffaloNow.generatedAt,
    scope: { kind: "public" },
    evidence: jobCollectionEvidence(buffaloNow, group.jobs),
    data: {
      asOf: buffaloNow.data.asOf,
      collection: {
        kind,
        slug: group.slug,
        label: group.label,
        indexable: group.jobs.length >= minimumIndexableJobs(kind),
      },
      jobs: group.jobs,
      facts: jobCollectionFacts(group.jobs),
      relatedGroups: [
        ...relatedGroups(kind, group.jobs, jobs),
        ...(kind === "location" ? otherLocationsGroup(group.slug, jobs) : []),
      ],
    },
  });
}
