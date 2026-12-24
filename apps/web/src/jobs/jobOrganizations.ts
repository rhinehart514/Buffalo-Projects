import { z } from "zod";

import {
  isEmployerNameOptedOut,
  isEmployerOptedOut,
} from "@/jobs/employerOptOuts";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { organizationIdentity } from "@/publicData/identity";

export const JOB_ORGANIZATION_CATALOG_VERSION = 1 as const;

export interface JobOrganizationRecord {
  id: string;
  name: string;
  aliases: readonly string[];
  firstSeenAt: string;
  lastSeenAt: string;
  activeOpeningCount: number;
  sourceIds: readonly string[];
  observedLocations: readonly string[];
}

export interface JobOrganizationCatalog {
  schemaVersion: typeof JOB_ORGANIZATION_CATALOG_VERSION;
  generatedAt: string;
  organizations: readonly JobOrganizationRecord[];
}

export const JobOrganizationCatalogSchema = z.object({
  schemaVersion: z.literal(JOB_ORGANIZATION_CATALOG_VERSION),
  generatedAt: z.string().datetime(),
  organizations: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      aliases: z.array(z.string()),
      firstSeenAt: z.string().datetime(),
      lastSeenAt: z.string().datetime(),
      activeOpeningCount: z.number().int().nonnegative(),
      sourceIds: z.array(z.string()),
      observedLocations: z.array(z.string()),
    }),
  ),
});

export function jobOrganizationId(name: string): string {
  return organizationIdentity(name).id;
}

function employerName(job: PublishedJob): string | null {
  return job.employer?.trim() || null;
}

function observedLocation(job: PublishedJob): string | null {
  return (job.location.display ?? job.location.original)?.trim() || null;
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

/**
 * Upserts the durable organization catalog from replaceable opening records.
 * Organizations remain known when their current opening count returns to zero,
 * unless they asked to be left out; then they are forgotten.
 */
export function buildJobOrganizationCatalog(
  previous: JobOrganizationCatalog | null,
  jobs: readonly PublishedJob[],
  generatedAt: string,
): JobOrganizationCatalog {
  const records = new Map<string, JobOrganizationRecord>();
  for (const organization of previous?.organizations ?? []) {
    if (
      [organization.name, ...organization.aliases].some(isEmployerNameOptedOut)
    ) {
      continue;
    }
    const id = jobOrganizationId(organization.name);
    const known = records.get(id);
    if (!known) {
      records.set(id, { ...organization, id, activeOpeningCount: 0 });
      continue;
    }
    records.set(id, {
      ...known,
      aliases: uniqueSorted(
        [...known.aliases, ...organization.aliases, organization.name].filter(
          (alias) => alias !== known.name,
        ),
      ),
      firstSeenAt:
        organization.firstSeenAt < known.firstSeenAt
          ? organization.firstSeenAt
          : known.firstSeenAt,
      lastSeenAt:
        organization.lastSeenAt > known.lastSeenAt
          ? organization.lastSeenAt
          : known.lastSeenAt,
      sourceIds: uniqueSorted([...known.sourceIds, ...organization.sourceIds]),
      observedLocations: uniqueSorted([
        ...known.observedLocations,
        ...organization.observedLocations,
      ]).slice(0, 40),
    });
  }
  const activeById = new Map<string, PublishedJob[]>();

  for (const job of jobs) {
    if (isEmployerOptedOut(job)) {
      continue;
    }
    const name = employerName(job);
    if (!name) {
      throw new Error(
        `Job ${job.id ?? job.externalId ?? "unknown"} does not identify a hiring organization`,
      );
    }
    const id = jobOrganizationId(name);
    const active = activeById.get(id);
    if (active) {
      active.push(job);
    } else {
      activeById.set(id, [job]);
    }
  }

  for (const [id, openings] of activeById) {
    const names = uniqueSorted(
      openings
        .map(employerName)
        .filter((name): name is string => Boolean(name)),
    );
    const existing = records.get(id);
    const name = existing?.name ?? names[0]!;
    records.set(id, {
      id,
      name,
      aliases: uniqueSorted(
        [...(existing?.aliases ?? []), ...names].filter(
          (alias) => alias !== name,
        ),
      ),
      firstSeenAt: existing?.firstSeenAt ?? generatedAt,
      lastSeenAt: generatedAt,
      activeOpeningCount: openings.length,
      sourceIds: uniqueSorted([
        ...(existing?.sourceIds ?? []),
        ...openings.map((job) => job.sourceId),
      ]),
      observedLocations: uniqueSorted([
        ...(existing?.observedLocations ?? []),
        ...openings
          .map(observedLocation)
          .filter((location): location is string => Boolean(location)),
      ]).slice(0, 40),
    });
  }

  return {
    schemaVersion: JOB_ORGANIZATION_CATALOG_VERSION,
    generatedAt,
    organizations: [...records.values()].sort((left, right) =>
      left.name.localeCompare(right.name),
    ),
  };
}
