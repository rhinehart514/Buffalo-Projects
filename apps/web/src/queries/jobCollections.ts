import {
  defineQueryProjection,
  type QueryProjection,
} from "@buffalo/projection-contracts";

import type { BuffaloNowJob, BuffaloNowProjection } from "./buffaloNow";

export type JobCollectionKind = "employer" | "location" | "sector";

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
    readonly sources: number;
    readonly latestCheck: string | null;
  };
  readonly relatedGroups: readonly JobCollectionRelatedGroup[];
}

export type JobCollectionProjection = QueryProjection<
  "buffalo-now",
  JobCollectionProjectionData
>;

const MIN_INDEXABLE_COLLECTION_JOBS = 3;

function pathFor(kind: JobCollectionKind, job: BuffaloNowJob): string | null {
  if (kind === "employer") {
    return job.employerPath;
  }
  if (kind === "location") {
    return job.locationPath;
  }
  return job.sectorPath;
}

function labelFor(kind: JobCollectionKind, job: BuffaloNowJob): string | null {
  if (kind === "employer") {
    return job.employer;
  }
  if (kind === "location") {
    return job.city;
  }
  return job.sector
    ? job.sector
        .split("_")
        .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
        .join(" ")
    : null;
}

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
  projection: BuffaloNowProjection,
): readonly string[] {
  return groupsFor(kind, projection.data.jobs).map(({ slug }) => slug);
}

function relatedLinks(
  kind: JobCollectionKind,
  selectedIds: ReadonlySet<string>,
  jobs: readonly BuffaloNowJob[],
): readonly JobCollectionLink[] {
  return groupsFor(kind, jobs)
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
    .slice(0, 8);
}

function relatedGroups(
  kind: JobCollectionKind,
  jobs: readonly BuffaloNowJob[],
  allJobs: readonly BuffaloNowJob[],
): readonly JobCollectionRelatedGroup[] {
  const ids = new Set(jobs.map((job) => job.id));
  const employers = relatedLinks("employer", ids, allJobs);
  const locations = relatedLinks("location", ids, allJobs);
  const sectors = relatedLinks("sector", ids, allJobs);
  const groups =
    kind === "employer"
      ? [
          { title: "Places represented", links: locations },
          { title: "Fields represented", links: sectors },
        ]
      : kind === "location"
        ? [
            { title: "Employers hiring here", links: employers },
            { title: "Fields represented", links: sectors },
          ]
        : [
            { title: "Employers hiring", links: employers },
            { title: "Places represented", links: locations },
          ];
  return groups.filter((group) => group.links.length > 0);
}

export function getJobCollectionProjection(
  kind: JobCollectionKind,
  slug: string,
  buffaloNow: BuffaloNowProjection,
): JobCollectionProjection | null {
  const group = groupsFor(kind, buffaloNow.data.jobs).find(
    (candidate) => candidate.slug === slug,
  );
  if (!group) {
    return null;
  }
  const sourceIds = new Set(group.jobs.map((job) => job.sourceId));
  const cities = new Set(
    group.jobs
      .map((job) => job.city)
      .filter((city): city is string => Boolean(city)),
  );
  const evidence = buffaloNow.evidence.filter((entry) =>
    sourceIds.has(entry.sourceId),
  );
  const checks = group.jobs.map((job) => job.checkedAt).sort();

  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "public.jobs-collection",
    kind: "buffalo-now",
    version: "1.0.0",
    generatedAt: buffaloNow.generatedAt,
    scope: { kind: "public" },
    evidence,
    data: {
      asOf: buffaloNow.data.asOf,
      collection: {
        kind,
        slug: group.slug,
        label: group.label,
        indexable: group.jobs.length >= MIN_INDEXABLE_COLLECTION_JOBS,
      },
      jobs: group.jobs,
      facts: {
        employers: new Set(group.jobs.map((job) => job.employer)).size,
        locations: cities.size,
        sectors: new Set(group.jobs.map((job) => job.sector)).size,
        listingsWithPay: group.jobs.filter((job) => job.pay).length,
        sources: sourceIds.size,
        latestCheck: checks.at(-1) ?? null,
      },
      relatedGroups: relatedGroups(kind, group.jobs, buffaloNow.data.jobs),
    },
  });
}
